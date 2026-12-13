import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, resolve, sep } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { coordinates, fixtureTrip, locations } from "./routing-fixture.mjs";

const dist = resolve(process.env.ROAMRY_ROUTING_TEST_DIST ?? "preview/dist");
const playwright = process.env.ROAMRY_PLAYWRIGHT_MODULE;
const { chromium } = await import(
  playwright ? pathToFileURL(playwright).href : "playwright"
);

test("selects two indexed cities, shows Valhalla estimates and draws the returned line, and handles failures", async (t) => {
  let routeAttempts = 0;
  const inputs = [];
  const server = createServer(async (request, response) => {
    try {
      const path = new URL(request.url, "http://localhost").pathname;
      if (path === "/api/route" && request.method === "POST") {
        let body = "";
        for await (const chunk of request) body += chunk;
        inputs.push(JSON.parse(body));
        routeAttempts++;
        const payload = [{ trip: fixtureTrip() }, { error_code: 442 }, {}][
          routeAttempts - 1
        ];
        return response
          .writeHead([200, 400, 503][routeAttempts - 1], {
            "Content-Type": "application/json",
          })
          .end(JSON.stringify(payload));
      }
      const file = resolve(dist, "." + (path === "/" ? "/index.html" : path));
      if (!file.startsWith(dist + sep)) return response.writeHead(404).end();
      const data = await readFile(file);
      const types = {
        ".mjs": "text/javascript",
        ".html": "text/html",
        ".css": "text/css",
        ".json": "application/json",
      };
      response
        .writeHead(200, {
          "Content-Type": types[extname(file)] ?? "application/octet-stream",
        })
        .end(data);
    } catch {
      response.writeHead(404).end();
    }
  });
  await new Promise((listening) => server.listen(0, "127.0.0.1", listening));
  t.after(() => server.close());

  const browser = await chromium.launch({
    executablePath: process.env.ROAMRY_CHROMIUM || undefined,
    args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
  });
  t.after(() => browser.close());
  const page = await browser.newPage({ locale: "en", reducedMotion: "reduce" });
  await page.route("https://tiles.openfreemap.org/styles/*", (route) =>
    route.fulfill({
      json: {
        version: 8,
        sources: {},
        layers: [
          {
            id: "background",
            type: "background",
            paint: { "background-color": "#eeeadf" },
          },
        ],
      },
    }),
  );
  await page.route("https://api.open-meteo.com/**", (route) => route.abort());
  const response = await page.goto(
    `http://127.0.0.1:${server.address().port}/`,
  );
  assert.equal(response.status(), 200);
  await page.locator("canvas.maplibregl-canvas").waitFor();
  await page.evaluate(async () => {
    const { Map } = await import("/vendor/maplibre-gl.mjs");
    const addLayer = Map.prototype.addLayer;
    Map.prototype.addLayer = function (layer, ...args) {
      if (layer.id === "roamry-route") window.testRouteMap = this;
      return addLayer.call(this, layer, ...args);
    };
  });

  const calculate = page.getByRole("button", { name: "Calculate route" });
  assert.equal(await calculate.isDisabled(), true);
  for (const [city, use] of [
    ["Kuala Lumpur", "start"],
    ["Petaling Jaya", "destination"],
  ]) {
    await page.getByRole("searchbox").fill(city);
    await page.getByRole("button", { name: "Search", exact: true }).click();
    await page
      .getByRole("button", { name: `${city}, Malaysia`, exact: true })
      .click();
    assert.equal(
      await page.locator('.city-result[aria-current="location"]').count(),
      1,
    );
    await page
      .getByRole("button", { name: `Set as ${use}`, exact: true })
      .click();
  }
  assert.equal(routeAttempts, 0);

  await calculate.click();
  await page
    .locator("#route-status")
    .filter({
      hasText: /Driving · 11\.752 km · 28 min, 6 sec · Valhalla estimate/,
    })
    .waitFor();
  await page.waitForFunction(() =>
    window.testRouteMap?.getLayer("roamry-route"),
  );
  assert.equal(
    await page.locator("#route-status").getAttribute("data-state"),
    "success",
  );
  const colors = await page.evaluate(() =>
    ["roamry-route", "roamry-route-halo"].map((layer) =>
      window.testRouteMap.getPaintProperty(layer, "line-color").toUpperCase(),
    ),
  );
  assert.deepEqual(colors, ["#7E748C", "#FFFFFF"]);
  const line = await page.evaluate(async () => {
    const source = window.testRouteMap.getSource("roamry-route");
    return (await source.getData()).features[0].geometry;
  });
  assert.deepEqual(line, { type: "LineString", coordinates });
  assert.deepEqual(inputs[0].locations, locations);
  assert.equal(inputs[0].costing, "auto");

  await calculate.click();
  await page
    .locator("#route-status")
    .filter({ hasText: "No route found." })
    .waitFor();
  await calculate.click();
  await page
    .locator("#route-status")
    .filter({ hasText: "Route service is unavailable." })
    .waitFor();
  assert.equal(
    await page.locator("#route-status").getAttribute("data-state"),
    "error",
  );
  const featureCount = await page.evaluate(async () => {
    const source = window.testRouteMap.getSource("roamry-route");
    return (await source.getData()).features.length;
  });
  assert.equal(featureCount, 0);
});
