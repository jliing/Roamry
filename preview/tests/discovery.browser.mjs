// Isolated fixture-only browser test. No public geocoder, map or weather calls.
import assert from "node:assert/strict";
import test from "node:test";
import { resolve, sep } from "node:path";
import { chromium } from "playwright";

const origin = "https://roamry.test";
const dist = resolve(process.env.ROAMRY_DISCOVERY_TEST_DIST ?? "preview/dist");
test("mobile place search, proximity and viewport, provenance and local favorites", async (t) => {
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
  const errors = [],
    queries = [],
    geocodes = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/*", async (route) => {
    const request = route.request(),
      url = new URL(request.url());
    if (url.hostname === "photon.komoot.io") {
      geocodes.push(url.search);
      return route.fulfill({
        json: {
          type: "FeatureCollection",
          features: [
            {
              type: "Feature",
              properties: {
                osm_type: "N",
                osm_id: 41,
                type: "house",
                street: "Fixture Street",
                housenumber: "5",
              },
              geometry: { type: "Point", coordinates: [101, 3] },
            },
          ],
        },
      });
    }
    if (url.origin !== origin) return route.abort();
    if (url.pathname === "/discovery-config.mjs")
      return route.fulfill({
        contentType: "text/javascript",
        body: 'export const discoveryUrl="/api/overpass", photonUrl="https://photon.komoot.io/api/";',
      });
    if (url.pathname === "/api/overpass") {
      queries.push(new URLSearchParams(request.postData()).get("data"));
      return route.fulfill({
        json: {
          elements: [0.001, 0.004, 0.007].map((delta, i) => ({
            type: "node",
            id: i + 2,
            lat: 3 + delta,
            lon: 101,
            tags: {
              name: "Museum " + i,
              tourism: "museum",
              charge: "10 MYR",
              "addr:street": "Test Road",
              website: "https://museum.example.org",
              opening_hours: "Mo 09:00-12:00",
            },
            timestamp: "2025-02-01T00:00:00Z",
          })),
        },
      });
    }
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
  const get = (id) => page.locator("#" + id);
  const hits = page.locator("#discovery-results button");
  await page.goto(origin);
  await page.locator("#map.leaflet-container").waitFor();
  assert.equal(await get("discovery-category").locator("option").count(), 16);
  await get("city-scope").selectOption("world");
  await get("city-query").fill("5 Fixture Street");
  assert.equal(geocodes.length, 0);
  await get("city-form").locator("button").click();
  await get("city-results").locator("button").click();
  assert.deepEqual(geocodes, ["?q=5+Fixture+Street&limit=8"]);
  const details = get("discovery-details");
  for (const property of [
    "Opening hours",
    "About",
    "Photo",
    "Website",
    "Listed price",
    "Source record updated",
  ])
    assert((await details.innerText()).includes(property + " · Unavailable"));
  assert.match(await details.innerText(), /Photon/);
  await get("discovery-category").selectOption("museums");
  await get("discovery-form").locator("button").click();
  await hits.nth(2).waitFor();
  assert.match(queries[0], /around:1000/);
  for (const [value, n] of [
    ["250", 1],
    ["500", 2],
    ["1000", 3],
  ]) {
    await get("discovery-radius").selectOption(value);
    assert.equal(await hits.count(), n);
  }
  assert.equal(queries.length, 1);
  await hits.first().click();
  const record = await details.innerText();
  for (const item of [
    "Test Road",
    "Museum",
    "10 MYR",
    "Mo 09:00-12:00",
    "2025-02-01",
    "OpenStreetMap",
    "Overpass",
    "ODbL",
  ])
    assert(record.includes(item), item);
  await get("favorite-toggle").click();
  await page.reload();
  await get("favorites").locator("summary").click();
  await get("favorite-list").locator("button").click();
  assert.match(await details.innerText(), /Museum 0/);
  await get("favorite-toggle").click();
  assert.equal(await get("favorite-list").locator("button").count(), 0);
  for (const language of ["zh", "ms", "en"]) {
    await get("language").selectOption(language);
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }
  for (let i = 0; i < 4; i++)
    await page.locator(".leaflet-control-zoom-in").click({ delay: 250 });
  await get("discovery-category").selectOption("museums");
  await get("discovery-viewport").check();
  await get("discovery-form").locator("button").click();
  await hits.first().waitFor();
  assert.equal(queries.length, 2);
  assert(!queries[1].includes("around:"));
  assert.deepEqual(errors, []);
});
