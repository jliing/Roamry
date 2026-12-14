import { test } from "node:test";
import assert from "node:assert/strict";
import { dayForecast, describeForecast } from "./trip-weather.mjs";
import { copy } from "./copy.mjs";
import { mayUseNws, readAlerts } from "./weather-alerts.mjs";
import { lookupPlan, weatherAlternative } from "./planner-engine.mjs";
const now = Date.parse("2026-12-13T17:00:00Z"),
  date = "2026-12-14";
const city = { latitude: 3, longitude: 101 };
const clear = {
  date,
  condition: "sun",
  precipitation: 5,
  snow: 0,
  min: 17,
  max: 24,
};
const snapshot = {
  place: city,
  expires: now + 10000,
  weather: {
    timeZone: "Asia/Kuala_Lumpur",
    daily: [clear, { ...clear, date: "2026-12-23" }],
  },
};
function advice(change, alerts = []) {
  return dayForecast(
    {
      ...snapshot,
      weather: { ...snapshot.weather, daily: [{ ...clear, ...change }] },
    },
    city,
    date,
    alerts,
    now,
  );
}
test("matches destination-local dates only, marks gaps, expired data and uncertain outlooks", () => {
  const read = (d, point = city, at = now) =>
    dayForecast(snapshot, point, d, [], at);
  assert.equal(read(date).category, "parks");
  assert.equal(read("2026-12-23").longRange, true);
  assert.equal(read("2026-12-20").status, "unavailable");
  assert.equal(read("2026-12-13").status, "outside");
  assert.equal(read("2027-01-08").status, "outside");
  assert.equal(read(date, { ...city, latitude: 4 }).status, "unavailable");
  assert.equal(read(date, city, snapshot.expires).status, "unavailable");
  for (const lang of ["en", "zh", "ms"]) {
    const text = describeForecast(
      advice({ precipitation: null, snow: null, min: null, max: null }),
      lang,
      copy[lang].forecast,
    );
    assert.ok(text.includes(copy[lang].forecast.unknown));
    assert.doesNotMatch(text, /0%|0 cm|null|undefined/);
  }
});
test("rain and snow suggest museums, storm, fog and uncertain conditions do not suggest a park", () => {
  for (const entry of [
    { condition: "rain" },
    { condition: "snow" },
    { snow: 1 },
    { precipitation: 60 },
  ])
    assert.equal(advice(entry).category, "museums");
  for (const entry of [
    { condition: "storm" },
    { condition: "fog" },
    { condition: null },
    { precipitation: null },
    { precipitation: 50 },
  ])
    assert.equal(advice(entry).category, null);
});
const bulletin = {
  type: "FeatureCollection",
  features: [
    {
      id: "https://api.weather.gov/alerts/urn:oid:1.0.21",
      properties: {
        status: "Actual",
        messageType: "Update",
        event: "Fixture advisory",
        effective: "2026-12-13T16:55:00Z",
        expires: "2026-12-13T19:00:00Z",
        onset: "2026-12-13T18:00:00Z",
        ends: "2026-12-14T15:00:00Z",
      },
    },
  ],
};
test("NWS accepts effective actual alerts, suppresses date-specific outdoor suggestions and rejects false all-clear results", () => {
  assert.equal(mayUseNws(city), false);
  assert.equal(mayUseNws({ latitude: 40.7128, longitude: -74.006 }), true);
  const alerts = readAlerts(bulletin, now);
  assert.equal(advice({}, alerts).advice, "alert");
  assert.equal(advice({}, alerts).category, null);
  assert.equal(
    dayForecast(snapshot, city, "2026-12-23", alerts, now).category,
    "parks",
  );
  assert.deepEqual(readAlerts({ ...bulletin, features: [] }, now), []);
  for (const field of [
    { status: "Test" },
    { messageType: "Cancel" },
    { effective: "2026-12-14T00:00:00Z" },
    { expires: "2026-12-13T16:59:00Z" },
    { ends: "invalid" },
  ]) {
    const invalid = structuredClone(bulletin);
    Object.assign(invalid.features[0].properties, field);
    assert.throws(() => readAlerts(invalid, now));
  }
  const bad = structuredClone(bulletin);
  bad.features[0].id = "https://example.org/alerts/a";
  assert.throws(() => readAlerts(bad, now));
  assert.throws(() => readAlerts({}, now));
});
const point = (id, cat = "parks", hours = "24/7") => ({
  provider: "Overpass",
  category: cat,
  id: "osm:node:" + id,
  label: "test " + id,
  source: "https://www.openstreetmap.org/node/" + id,
  details: { names: [], hours },
  latitude: 3 + id / 10000,
  longitude: 101,
});
test("preview respects must visits, other days, closures, valid sources and freshly calculated stop times", async () => {
  const signal = new AbortController().signal;
  const plan = await lookupPlan(
    {
      date,
      mode: "pedestrian",
      roundTrip: true,
      center: city,
      interests: ["parks"],
      days: 2,
      must: [point(1)],
    },
    async () => [point(2), point(3), point(4), point(5)],
    signal,
  );
  const before = structuredClone(plan);
  const invalid = [
    point(9, "museums", "Mo off"),
    point(3, "museums"),
    { ...point(6, "museums"), source: "https://bad.example/" },
    point(7, "parks"),
    point(1000, "museums"),
  ];
  const preview = (records, matrix) =>
    weatherAlternative(plan, 0, "museums", async () => records, matrix, signal);
  assert.equal(await preview(invalid), null);
  const next = await preview(
    [...invalid, point(8, "museums")],
    async (points, mode) => {
      assert.equal(mode, "pedestrian");
      assert(points.some((p) => p.id === point(8).id));
      return () => 120;
    },
  );
  assert.equal(next.place.id, point(8).id);
  assert.equal(next.result.visits.length, plan.visits[0].length);
  assert(next.result.visits.includes(plan.must[0]));
  assert.equal(next.result.kind, "matrix");
  assert.equal(
    next.result.events.find((e) => e.place === next.place).travel,
    2,
  );
  await assert.rejects(
    preview([point(8, "museums")], async () => {
      throw Error("offline");
    }),
  );
  assert.deepEqual(plan, before);
});
