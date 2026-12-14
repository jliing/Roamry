// This phone regression intercepts every request. All weather and place
// records below are synthetic and confined to the isolated browser.
import assert from "node:assert/strict";
import { resolve, sep } from "node:path";
import test from "node:test";
import { chromium } from "playwright";

const origin = "https://roamry.test";
const dist = resolve(process.env.ROAMRY_WEATHER_TEST_DIST ?? "preview/dist");
const source = (id) => "https://www.openstreetmap.org/node/" + id;
const city = {
  id: "geonames:1",
  provider: "GeoNames",
  source: "https://www.geonames.org/1/",
  label: "Fixture City",
  latitude: 3,
  longitude: 101,
  category: "city",
  details: { names: [] },
};
const must = {
  id: "osm:node:1",
  source: source(1),
  provider: "Overpass",
  label: "Required visit",
  category: "heritage",
  latitude: 3.0001,
  longitude: 101,
  details: { names: [], hours: "24/7" },
};
const poi = (id, name, tags) => ({
  type: "node",
  id,
  lat: 3 + id / 10000,
  lon: 101,
  tags: { name, opening_hours: "24/7", ...tags },
});
const stops = Array.from({ length: 12 }, (_, i) =>
  poi(
    2 + i,
    "Fixture stop " + i,
    i === 0
      ? { tourism: "viewpoint" }
      : i % 2
        ? { amenity: "cafe" }
        : { tourism: "attraction" },
  ),
);
const indoor = poi(31, "Fixture Museum", { tourism: "museum" });
const outdoor = poi(32, "Fixture Park", { leisure: "park" });

function forecast() {
  const now = Math.floor(Date.now() / 1000);
  const offset = 8 * 3600;
  const tomorrow = (Math.floor((now + offset) / 86400) + 1) * 86400 - offset;
  const units = {
    time: "unixtime",
    weather_code: "wmo code",
    temperature_2m: "°C",
    snowfall: "cm",
    rain: "mm",
  };
  const hours = Array.from(
    { length: 12 },
    (_, i) => (Math.floor(now / 3600) + i) * 3600,
  );
  return {
    date: new Date((tomorrow + offset) * 1000).toISOString().slice(0, 10),
    data: {
      latitude: 3,
      longitude: 101,
      timezone: "Asia/Kuala_Lumpur",
      utc_offset_seconds: offset,
      current_units: {
        ...units,
        is_day: "",
        interval: "seconds",
        wind_speed_10m: "km/h",
        wind_direction_10m: "°",
      },
      current: {
        time: now - (now % 900),
        interval: 900,
        temperature_2m: 25,
        weather_code: 3,
        is_day: 1,
        snowfall: 0,
        rain: 0,
        wind_speed_10m: 8,
        wind_direction_10m: 145,
      },
      hourly_units: { ...units, precipitation_probability: "%" },
      hourly: {
        time: hours,
        temperature_2m: hours.map(() => 26),
        precipitation_probability: hours.map(() => 42),
        weather_code: hours.map(() => 2),
        snowfall: hours.map(() => 0),
        rain: hours.map(() => 0),
      },
      daily_units: {
        time: "unixtime",
        weather_code: "wmo code",
        temperature_2m_min: "°C",
        temperature_2m_max: "°C",
        precipitation_probability_max: "%",
        snowfall_sum: "cm",
      },
      daily: {
        time: [tomorrow, tomorrow + 86400],
        weather_code: [61, 0],
        temperature_2m_min: [18, 21],
        temperature_2m_max: [28, 27],
        precipitation_probability_max: [85, 5],
        snowfall_sum: [0, 0],
      },
    },
  };
}

test("local forecast dates only, with previews and explicit day-by-day confirmation", async (t) => {
  const browser = await chromium.launch({
    executablePath: process.env.ROAMRY_CHROMIUM || undefined,
    args: ["--disable-webgl", "--host-resolver-rules=MAP * ~NOTFOUND"],
  });
  t.after(() => browser.close());
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    locale: "en",
    timezoneId: "America/Los_Angeles",
    isMobile: true,
    hasTouch: true,
    reducedMotion: "reduce",
    serviceWorkers: "block",
  });
  page.setDefaultTimeout(12000);
  await page.addInitScript(
    (items) => {
      Object.defineProperty(globalThis, "LanguageModel", { value: undefined });
      localStorage.setItem("roamry.favorites.v1", JSON.stringify(items));
    },
    [
      city,
      must,
      {
        ...city,
        id: "geonames:2",
        source: "https://www.geonames.org/2/",
        latitude: 40.713,
        longitude: -74.006,
        label: "Alert location",
      },
    ],
  );
  let nws = 0;
  const errors = [],
    lookups = [],
    weatherRequests = [];
  const { date, data } = forecast();
  page.on("pageerror", (err) => errors.push(err.message));
  await page.route("**/*", (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.hostname === "api.weather.gov") {
      nws++;
      assert.equal(url.searchParams.get("point"), "40.7130,-74.0060");
      const time = (delta) => new Date(Date.now() + delta).toISOString();
      return route.fulfill({
        headers: { "access-control-allow-origin": "*" },
        json: {
          type: "FeatureCollection",
          features: [
            {
              id: "https://api.weather.gov/alerts/urn:oid:1.2.3",
              properties: {
                event: "Wind fixture",
                effective: time(-60000),
                expires: time(300000),
                status: "Actual",
                messageType: "Alert",
              },
            },
          ],
        },
      });
    }
    if (url.hostname === "api.open-meteo.com") {
      if (url.searchParams.get("latitude") === "40.713") return route.abort();
      weatherRequests.push(url.search);
      return route.fulfill({
        json: data,
        headers: { "access-control-allow-origin": "*" },
      });
    }
    if (/sources_to_targets|transitous|ollama/.test(url.href))
      errors.push("Unexpected route or AI call");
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
    if (url.pathname === "/api/overpass") {
      const query = new URLSearchParams(request.postData()).get("data");
      const alternative = query.includes("^museum$")
        ? indoor
        : query.includes("park|garden")
          ? outdoor
          : null;
      if (alternative) lookups.push(alternative.id);
      return route.fulfill({
        json: { elements: alternative ? [alternative] : stops },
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
  await page.goto(origin);
  await page.locator("#map.leaflet-container").waitFor();
  await page.locator("#favorites summary").click();
  await page.locator("#favorite-list").getByText(city.label).click();
  await page.locator("#weather-panel .weather-temp").waitFor();
  assert.match(
    await page.locator("#weather-panel .weather-temp").innerText(),
    /25\s*°C/,
  );
  const hour = page.locator("#weather-panel .weather-hour").first();
  assert.match(await hour.innerText(), /42\s*%/);
  assert.match(await hour.innerText(), /26\s*°C/);
  assert.match(await hour.locator(".weather-snow").innerText(), /0\s*cm/);
  await page.locator("#planner summary").click();
  await page.locator("#planner-days").selectOption("3");
  await page.locator("#planner-date").fill(date);
  await page.locator('#planner-must input[value="osm:node:1"]').check();
  await page.locator("#planner form button[type=submit]").click();
  const day = (i) => page.locator('[data-plan-day="' + i + '"]');
  const forecastText = (i) => day(i).locator("[data-day-weather]").innerText();
  const visits = (i) =>
    day(i)
      .locator("[data-visit]")
      .evaluateAll((links) => links.map((a) => a.href));
  const allVisits = () => Promise.all([0, 1, 2].map(visits));
  await day(2).locator("[data-visit]").first().waitFor();
  assert.match(await forecastText(0), /rain/i);
  assert.match(await forecastText(0), /85\s*%/);
  assert.match(await forecastText(1), /clear|sun/i);
  assert.match(await forecastText(1), /\b5\s*%/);
  assert.match(await forecastText(2), /outside|unavailable|beyond/i);
  assert.doesNotMatch(await forecastText(2), /\d\s*(?:%|°C)/);
  assert.equal(
    await day(2).locator("[data-weather-preview]:enabled").count(),
    0,
  );
  assert.deepEqual(lookups, []);
  const original = await allVisits();
  assert(original[0].includes(must.source));
  const preview = async (i, alternative) => {
    const before = await allVisits();
    await day(i).locator("[data-weather-preview]").click();
    const proposal = day(i).locator("[data-weather-proposal]");
    await proposal.waitFor();
    assert((await proposal.innerText()).includes(alternative.tags.name));
    assert.deepEqual(await allVisits(), before, "preview may not change stops");
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  };
  await preview(0, indoor);
  await day(0).locator("[data-weather-cancel]").click();
  await day(0).locator("[data-weather-proposal]").waitFor({ state: "hidden" });
  assert.deepEqual(await allVisits(), original);

  // A proposal applies to the precise itinerary that the traveller reviewed.
  await preview(0, indoor);
  await day(0)
    .getByRole("button", { name: /^Later/ })
    .first()
    .click();
  assert.notDeepEqual(await visits(0), original[0]);
  assert.equal(await day(0).locator("[data-weather-apply]:enabled").count(), 0);
  assert(!(await visits(0)).includes(source(indoor.id)));

  await preview(0, indoor);
  await day(0).locator("[data-weather-apply]").click();
  await day(0)
    .locator('[data-visit][href="' + source(indoor.id) + '"]')
    .waitFor();
  const confirmed = await allVisits();
  assert(confirmed[0].includes(must.source));
  assert.deepEqual(confirmed.slice(1), original.slice(1));
  await preview(1, outdoor);
  await day(1).locator("[data-weather-apply]").click();
  await day(1)
    .locator('[data-visit][href="' + source(outdoor.id) + '"]')
    .waitFor();
  assert.deepEqual(await visits(0), confirmed[0]);
  assert.deepEqual(await visits(2), original[2]);
  assert.deepEqual([...new Set(lookups)], [indoor.id, outdoor.id]);
  assert.equal(
    weatherRequests.length,
    1,
    "one location forecast covers both available trip dates",
  );
  const saved = await allVisits();
  await page.locator("#favorite-list").getByText("Alert location").click();
  const check = page.locator("#check-nws");
  await check.waitFor();
  assert.equal(nws, 0);
  await check.click();
  await page.locator("#weather-alerts").getByText("Wind fixture").waitFor();
  assert.equal(nws, 1);
  assert.match(await forecastText(0), /unavailable/i);
  await page.locator("#favorite-list").getByText(city.label).click();
  assert.equal(
    await page.locator("#weather-alerts").getByText("Wind fixture").count(),
    0,
  );
  assert.deepEqual(await allVisits(), saved);
  assert.deepEqual(errors, []);
});
