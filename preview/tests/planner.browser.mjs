// Isolated browser regression. Synthetic records never leave this local fixture.
import assert from "node:assert/strict";
import test from "node:test";
import { resolve, sep } from "node:path";
import { chromium } from "playwright";

import { encodeShape } from "./routing-fixture.mjs";
const origin = "https://roamry.test";
const dist = resolve(process.env.ROAMRY_PLANNER_TEST_DIST ?? "preview/dist");
const source = (id) => "https://www.openstreetmap.org/node/" + id;
const favorites = [
  {
    id: "geonames:1",
    provider: "GeoNames",
    source: "https://www.geonames.org/1/",
    label: "Fixture City",
    latitude: 3,
    longitude: 101,
    category: "city",
    details: { names: [] },
  },
  ...["Fixture Hotel", "Fixture Museum"].map((label, i) => ({
    id: "osm:node:" + (i + 1),
    source: source(i + 1),
    provider: "Overpass",
    label,
    category: i ? "museums" : "hotels",
    latitude: 3.0001 + i * 0.0001,
    longitude: 101,
    details: { names: [], hours: "24/7", price: i ? "10 MYR" : "" },
  })),
];
const rows = Array.from({ length: 8 }, (_, i) => ({
  type: "node",
  id: i + 3,
  lat: 3.001 + i * 0.0005,
  lon: 101,
  tags: {
    name: "Fixture POI " + i,
    ...(i % 2 ? { amenity: "cafe" } : { tourism: "attraction" }),
  },
}));

test("offline mobile itinerary without AI or matrix uses sourced stops and supports day and trip edits", async (t) => {
  const browser = await chromium.launch({
    executablePath: process.env.ROAMRY_CHROMIUM || undefined,
    args: ["--disable-webgl", "--host-resolver-rules=MAP * ~NOTFOUND"],
  });
  t.after(() => browser.close());
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    locale: "en",
    isMobile: true,
    hasTouch: true,
    reducedMotion: "reduce",
    serviceWorkers: "block",
  });
  page.setDefaultTimeout(12000);
  await page.addInitScript((items) => {
    Object.defineProperty(globalThis, "LanguageModel", { value: undefined });
    localStorage.setItem("roamry.favorites.v1", JSON.stringify(items));
  }, favorites);
  const errors = [];
  const diet = "PrivateDietNote";
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/*", (route) => {
    const request = route.request(),
      url = new URL(request.url());
    if ([url.href, request.postData()].some((v) => v?.includes(diet)))
      errors.push("Dietary note sent to provider");
    if (/sources_to_targets|transitous|ollama/i.test(url.href))
      errors.push("Unexpected routing or model request");
    if (url.origin !== origin) return route.abort();
    if (url.pathname === "/discovery-config.mjs")
      return route.fulfill({
        contentType: "text/javascript",
        body: 'export const discoveryUrl="/api/overpass", photonUrl=null;',
      });
    if (url.pathname === "/routing-config.mjs")
      return route.fulfill({
        contentType: "text/javascript",
        body: "export const routeEndpoint=null, matrixEndpoint=null;",
      });
    if (url.pathname === "/api/overpass")
      return route.fulfill({
        json: {
          elements: [
            ...rows,
            {
              ...rows[0],
              id: -1,
              tags: { name: "Invalid record", tourism: "attraction" },
            },
          ],
        },
      });
    const file = resolve(
      dist,
      url.pathname === "/" ? "index.html" : "." + url.pathname,
    );
    if (!file.startsWith(dist + sep)) return route.abort();
    return route.fulfill({
      path: file,
      ...(file.endsWith(".mjs") ? { contentType: "text/javascript" } : {}),
    });
  });
  await page.goto(origin);
  const get = (id) => page.locator("#" + id);
  await page.locator("#map.leaflet-container").waitFor();
  await get("favorites").locator("summary").click();
  await get("favorite-list").getByText("Fixture City").click();
  const planner = get("planner");
  await planner.locator("summary").click();
  await get("planner-days").selectOption("2");
  await get("planner-date").fill("2031-06-09");
  await get("planner-party").fill("2");
  await get("planner-budgetAmount").fill("480");
  await get("planner-pace").selectOption("normal");
  await get("planner-diet").fill(diet);
  await get("planner-mode").selectOption("bicycle");
  await get("planner-lodging").selectOption(favorites[1].id);
  await get("planner-must").locator('input[value="osm:node:2"]').check();
  const build = planner.locator("form button[type=submit]");
  await build.click();
  const day = (i) => planner.locator('[data-plan-day="' + i + '"]');
  const visits = (i) => day(i).locator("[data-visit]");
  await visits(1).first().waitFor();
  assert.equal(await planner.locator("[data-plan-day] h3").count(), 2);
  const text = await planner.innerText();
  assert.match(text, /10 MYR/);
  assert.match(text, /480/);
  assert.match(text, /proximity|matrix.*unavailable|travel time.*unavailable/i);
  assert.match(text, /unknown|unavailable|unverified|not verified/i);
  assert.match(text, /meal|lunch/i);
  assert.match(text, /rest|break/i);
  assert.doesNotMatch(text, /Invalid record/);

  const records = new Map([
    [favorites[2].source, favorites[2].label],
    ...rows.map((row) => [source(row.id), row.tags.name]),
  ]);
  async function checkSources() {
    const links = await planner
      .locator("[data-visit]")
      .evaluateAll((nodes) => nodes.map((el) => [el.href, el.textContent]));
    assert.equal(new Set(links.map(([url]) => url)).size, links.length);
    assert(links.some(([url]) => url === favorites[2].source));
    for (const [url, label] of links)
      assert(records.has(url) && label.includes(records.get(url)), label);
    return links;
  }
  const original = await checkSources();
  const first = await day(0).innerText();
  const count = await visits(1).count();
  assert(count >= 2);
  await day(1).locator("[data-remove]:enabled").last().click();
  assert.equal(await visits(1).count(), count - 1);
  await day(1).locator("[data-regenerate]").click();
  await visits(1)
    .nth(count - 1)
    .waitFor();
  assert.equal(await day(0).innerText(), first);
  await checkSources();
  await day(1).locator("[data-remove]:enabled").last().click();
  await build.click();
  await visits(1)
    .nth(count - 1)
    .waitFor();
  assert.deepEqual(await checkSources(), original);
  await day(0).getByText("Review stops in route planner").click();
  assert.match(await get("route-origin").innerText(), /Fixture Hotel/);
  assert.equal(await get("route-mode").inputValue(), "bicycle");
  for (const language of ["zh", "ms", "en"]) {
    await get("language").selectOption(language);
    assert.equal(await get("planner-diet").inputValue(), diet);
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }

  // Reload in an operator configuration with a directed matrix. A complete
  // road response must replace its estimates only on the matching day.
  await page.route(origin + "/routing-config.mjs", (route) =>
    route.fulfill({
      contentType: "text/javascript",
      body: 'export const routeEndpoint="/api/route", matrixEndpoint="/api/sources_to_targets";',
    }),
  );
  let requests = 0;
  await page.route(origin + "/api/sources_to_targets", (route) => {
    requests++;
    const { sources, targets } = route.request().postDataJSON();
    assert.deepEqual(sources, targets);
    assert.ok(!route.request().postData().includes(diet));
    return route.fulfill({
      json: {
        sources_to_targets: sources.map((_, i) =>
          sources.map((_, j) => ({
            from_index: i,
            to_index: j,
            time: i === j ? 0 : j === (i + 1) % sources.length ? 120 : 900,
          })),
        ),
      },
    });
  });
  await page.route(origin + "/api/route", (route) => {
    const { locations } = route.request().postDataJSON();
    const legs = locations.slice(1).map((_, i) => ({
      summary: { length: 1, time: 360 },
      shape: encodeShape(locations.slice(i, i + 2).map((p) => [p.lon, p.lat])),
      maneuvers: [{ travel_mode: "pedestrian" }],
    }));
    return route.fulfill({
      json: {
        trip: {
          locations,
          status: 0,
          units: "kilometers",
          summary: { length: legs.length, time: 360 * legs.length },
          legs,
        },
      },
    });
  });
  await page.reload();
  await get("favorite-list")
    .getByText("Fixture City")
    .waitFor({ state: "attached" });
  if (!(await get("favorite-list").isVisible()))
    await get("favorites").locator("summary").click();
  await get("favorite-list").getByText("Fixture City").click();
  if (!(await build.isVisible())) await planner.locator("summary").click();
  await get("planner-days").selectOption("1");
  await get("planner-mode").selectOption("pedestrian");
  await get("planner-lodging").selectOption(favorites[1].id);
  await get("planner-diet").fill(diet);
  await build.click();
  await day(0)
    .getByText(/Valhalla time matrix/)
    .waitFor();
  assert.equal(requests, 1);
  assert.match(await day(0).innerText(), /09:02/);
  await day(0).getByText("Review stops in route planner").click();
  await get("route-form").locator("button[type=submit]").click();
  await day(0)
    .getByText(/Calculated route/)
    .waitFor();
  assert.match(await day(0).innerText(), /09:06/);
  await day(0).locator("[data-remove]").last().click();
  assert.doesNotMatch(await day(0).innerText(), /Calculated route/);
  assert.deepEqual(errors, []);
});
