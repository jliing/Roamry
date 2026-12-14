// Isolated Chromium regression. The city index comes from the build, while
// every matrix, estimate and path below is a synthetic test fixture.
import assert from "node:assert/strict";
import { resolve, sep } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { encodeShape, fixtureTrip, locations } from "./routing-fixture.mjs";

const dist = resolve(process.env.ROAMRY_ROUTING_TEST_DIST ?? "preview/dist");
const playwright = process.env.ROAMRY_PLAYWRIGHT_MODULE;
const { chromium } = await import(
  playwright ? pathToFileURL(playwright).href : "playwright"
);
const origin = "https://roamry.test";
const [kl, pj] = locations;
const hotel = { lat: 3.08507, lon: 101.53281 }; // Shah Alam
const optimized = [hotel, pj, kl, hotel];

function roadTrip(points, lengths, times) {
  const sum = (values) => values.reduce((a, b) => a + b);
  return {
    status: 0,
    units: "kilometers",
    locations: points,
    summary: { length: sum(lengths), time: sum(times) },
    legs: lengths.map((length, i) => ({
      summary: { length, time: times[i] },
      shape: encodeShape(
        points.slice(i, i + 2).map(({ lon, lat }) => [lon, lat]),
      ),
      maneuvers: [{ travel_mode: "drive" }],
    })),
  };
}

// The initial order wins if the return leg is omitted (1200 vs 1300 s).
// Including it makes visiting Petaling Jaya first faster (1740 vs 2090 s).
const matrix = {
  units: "kilometers",
  sources_to_targets: [
    [0, 420, 740],
    [440, 0, 780],
    [890, 560, 0],
  ].map((row, from_index) =>
    row.map((time, to_index) => ({
      from_index,
      to_index,
      time,
      distance: time / 60,
    })),
  ),
};

async function isolatedApp(t, configure) {
  const browser = await chromium.launch({
    executablePath: process.env.ROAMRY_CHROMIUM || undefined,
    args: ["--disable-webgl", "--host-resolver-rules=MAP * ~NOTFOUND"],
  });
  t.after(() => browser.close());
  const page = await browser.newPage({
    locale: "en",
    reducedMotion: "reduce",
    serviceWorkers: "block",
  });
  const errors = [],
    requests = [],
    unexpected = [];
  page.setDefaultTimeout(12000);
  page.on("pageerror", (error) => errors.push(error.message));
  // No localhost server or public calls. Reject unexpected network requests
  // so an automatic fallback to a hosted routing service fails this test.
  await page.context().route("**/*", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (
      url.origin === origin &&
      request.method() === "GET" &&
      !url.pathname.startsWith("/api/")
    ) {
      const path = resolve(
        dist,
        url.pathname === "/" ? "index.html" : "." + url.pathname,
      );
      if (path.startsWith(dist + sep))
        return route.fulfill({
          path,
          ...(path.endsWith(".mjs") ? { contentType: "text/javascript" } : {}),
        });
    }
    if (
      !["tile.openstreetmap.org", "api.open-meteo.com"].includes(url.hostname)
    )
      unexpected.push(url.href);
    return route.abort();
  });
  await configure(page, requests);
  await page.goto(origin);
  await page.locator("#map.leaflet-container").waitFor();
  async function selectCity(city, action) {
    await page.locator("#city-query").fill(city);
    await page.locator("#city-form button").click();
    await page
      .getByRole("button", { name: city + ", Malaysia", exact: true })
      .click();
    await page.locator("#route-" + action).click();
  }
  const submit = page.locator('#route-form button[type="submit"]');
  const status = page.locator("#route-status");
  const order = page.locator("#route-order-status");
  const optimize = page.locator("#route-optimize");
  const summary = page.locator("#map-route-summary");
  const options = page.locator("#route-alternatives");
  const legs = page.locator("#route-legs li");
  const line = page.locator(
    '#map .leaflet-overlay-pane path[stroke-width="5"]',
  );
  const names = () =>
    page
      .locator("#route-waypoints li")
      .evaluateAll((rows) =>
        rows.map((row) => row.firstChild.textContent.split(",")[0]),
      );
  await selectCity("Kuala Lumpur", "set-origin");
  await selectCity("Petaling Jaya", "set-destination");
  assert.equal(requests.length, 0);
  t.after(() => {
    assert.deepEqual(unexpected, []);
    assert.deepEqual(errors, []);
  });
  return {
    page,
    requests,
    submit,
    status,
    order,
    optimize,
    summary,
    options,
    legs,
    line,
    names,
    selectCity,
  };
}

test("isolated Valhalla alternatives, hotel loop, directed matrix and service failures", async (t) => {
  const replies = [
    {
      json: {
        trip: fixtureTrip(),
        alternates: [{ trip: roadTrip(locations, [13], [1800]) }],
      },
    },
    { status: 503, json: {} },
    { json: matrix },
    { json: { trip: roadTrip(optimized, [10, 12, 20], [740, 560, 440]) } },
    { status: 503, json: {} },
  ];
  const {
    page,
    requests,
    submit,
    status,
    order,
    optimize,
    summary,
    options,
    legs,
    line,
    names,
    selectCity,
  } = await isolatedApp(t, async (page, requests) => {
    await page.route(origin + "/api/{route,sources_to_targets}", (route) => {
      const request = route.request();
      requests.push({
        path: new URL(request.url()).pathname,
        body: request.postDataJSON(),
      });
      const reply = replies.shift();
      return request.method() === "POST" && reply
        ? route.fulfill(reply)
        : route.abort();
    });
  });
  await submit.click();
  await status.filter({ hasText: "11.752 km" }).waitFor();
  await line.waitFor({ state: "attached" });
  await options.selectOption("1");
  await summary.filter({ hasText: /13 km · 30 min/ }).waitFor();
  assert.equal(requests.length, 1);
  assert.equal(requests[0].path, "/api/route");
  assert.deepEqual(requests[0].body.locations, locations);
  assert.equal(requests[0].body.alternates, 2);

  await selectCity("Shah Alam", "hotel");
  const original = ["Shah Alam", "Kuala Lumpur", "Petaling Jaya", "Shah Alam"];
  assert.deepEqual(await names(), original);
  assert(await summary.isHidden());
  assert(await options.isHidden());
  assert.equal(await line.count(), 0);
  await optimize.click();
  await order.filter({ hasText: /unavailable/i }).waitFor();
  assert.deepEqual(await names(), original);
  assert(await summary.isHidden());
  assert.equal(requests.length, 2);

  await optimize.click();
  await page.waitForFunction(() =>
    document
      .querySelectorAll("#route-waypoints li")[1]
      ?.textContent.includes("Petaling Jaya"),
  );
  assert.match(await order.innerText(), /travel time.*29 min/i);
  assert.deepEqual(await names(), original.toReversed());
  assert.equal(requests.length, 3);
  for (const { path, body } of requests.slice(1)) {
    assert.equal(path, "/api/sources_to_targets");
    assert.deepEqual(body.sources, [hotel, kl, pj]);
    assert.deepEqual(body.targets, body.sources);
    assert.equal(body.costing, "auto");
  }
  assert(await summary.isHidden());
  await submit.click();
  await status.filter({ hasText: /42 km · 29 min/ }).waitFor();
  assert.deepEqual(requests[3].body.locations, optimized);
  assert.equal(requests[3].body.alternates, undefined);
  assert.equal(await legs.count(), 3);
  assert.match(
    await legs.first().innerText(),
    /Shah Alam.*Petaling Jaya.*10 km/,
  );
  assert.match(await legs.last().innerText(), /Kuala Lumpur.*Shah Alam.*20 km/);
  assert.equal(await line.count(), 1);

  await submit.click();
  await status.filter({ hasText: /unavailable/i }).waitFor();
  assert.equal(await line.count(), 0);
  assert.equal(await legs.count(), 0);
  assert(await summary.isHidden());
  assert.deepEqual(await names(), original.toReversed());
  assert.equal(requests.length, 5);
});

// All MOTIS requests below are intercepted. Distances and times are synthetic.
function motisFixture(url) {
  const { searchParams } = new URL(url);
  const [from, to] = ["fromPlace", "toPlace"].map((key) => {
    const [lat, lon] = searchParams.get(key).split(",").map(Number);
    return { lat, lon };
  });
  const legGeometry = {
    points: encodeShape([
      [from.lon, from.lat],
      [to.lon, to.lat],
    ]),
    length: 2,
    precision: 6,
  };
  return {
    from,
    to,
    direct: [
      {
        duration: 600,
        legs: [{ from, to, mode: "CAR", distance: 12000, legGeometry }],
      },
    ],
  };
}

test("public defaults sort locally, request each leg once on click and retain only confirmed partial results on failure", async (t) => {
  const {
    page,
    requests,
    submit,
    status,
    order,
    optimize,
    summary,
    legs,
    line,
    names,
    selectCity,
  } = await isolatedApp(t, async (page, requests) => {
    await page.route(origin + "/routing-config.mjs", (route) =>
      route.fulfill({
        contentType: "text/javascript",
        body: "export const routeEndpoint = null, matrixEndpoint = null;",
      }),
    );
    await page.route("https://api.transitous.org/api/v6/plan?*", (route) => {
      const url = route.request().url();
      requests.push(url);
      return route.fulfill(
        requests.length === 2
          ? { status: 503, json: {} }
          : { json: motisFixture(url) },
      );
    });
  });
  await selectCity("Shah Alam", "hotel");
  await selectCity("Klang", "add");
  // Introduce a detour, then accept either direction of the same closed loop.
  await page
    .locator("#route-waypoints li")
    .nth(2)
    .getByRole("button", { name: "Later" })
    .click();
  const unsorted = await names();
  assert.equal(unsorted[2], "Klang");
  await optimize.click();
  await order.filter({ hasText: /proximity.*unavailable/i }).waitFor();
  const sorted = await names();
  assert.deepEqual(sorted.toSorted(), unsorted.toSorted());
  assert.equal(sorted[2], "Petaling Jaya");
  assert.equal(sorted[0], "Shah Alam");
  assert.equal(sorted.at(-1), "Shah Alam");
  assert.equal(requests.length, 0);
  assert(await summary.isHidden());
  await submit.click();
  await legs.first().waitFor();
  assert.equal(requests.length, 1);
  assert(await summary.isHidden());
  await submit.click();
  await status.filter({ hasText: /unavailable/i }).waitFor();
  assert.equal(requests.length, 2);
  assert.equal(await legs.count(), 1);
  assert(await summary.isHidden());
  await submit.click();
  await legs.nth(1).waitFor();
  assert.equal(requests.length, 3);
  assert.equal(requests[1], requests[2]);
  assert(await summary.isHidden());
  await page.locator("#route-reverse").click();
  assert.equal(await legs.count(), 0);
  assert.equal(await line.count(), 0);
  assert.deepEqual(await names(), sorted.toReversed());
  await page.locator("#route-mode").selectOption("transit");
  assert(await submit.isDisabled());
  assert.equal(requests.length, 3);
});
