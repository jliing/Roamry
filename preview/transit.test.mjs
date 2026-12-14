import assert from "node:assert/strict";
import { test } from "node:test";
import { TRANSIT_ENDPOINT, parseTransit, requestTransit } from "./transit.mjs";
import {
  coordinates,
  locations,
  fixtureTrip,
} from "./tests/routing-fixture.mjs";

const stops = locations.map(({ lat, lon }) => ({
  latitude: lat,
  longitude: lon,
  name: "Private name",
}));

// Synthetic MOTIS responses are isolated to tests; no requests to public services.
function journey(mode = "SUBURBAN") {
  const from = { ...locations[0], name: "From station" };
  const to = { ...locations[1], name: "To station" };
  const leg = {
    from,
    to,
    mode,
    startTime: "2026-02-03T10:15:00Z",
    displayName: "S9",
    legGeometry: {
      precision: 6,
      length: coordinates.length,
      points: fixtureTrip().legs[0].shape,
    },
    ...(mode === "SUBURBAN" ? {} : { distance: 10821 }),
  };
  const trip = { duration: 850, legs: [leg] };
  return { from, to, direct: [trip], itineraries: [trip] };
}

test("uses returned road distance, duration, mode and polyline for each street request", () => {
  for (const [mode, wire] of [
    ["auto", "CAR"],
    ["pedestrian", "WALK"],
    ["bicycle", "BIKE"],
  ]) {
    const result = parseTransit(journey(wire), stops, mode);
    assert.equal(result.mode, mode);
    assert.equal(result.distance, 10.821);
    assert.equal(result.estimatedDistance, false);
    assert.equal(result.duration, 850);
    assert.deepEqual(result.line.coordinates, coordinates);
    assert.deepEqual(result.legs, [{ distance: 10.821, duration: 850 }]);
    assert.equal(result.details, "");
  }
});

test("measures the full returned transit geometry and preserves stop names and boarding details", () => {
  const result = parseTransit(journey(), stops);
  assert.equal(result.provider, "Transitous");
  assert.equal(result.estimatedDistance, true);
  assert(result.distance > 10 && result.distance < 11);
  assert.equal(result.duration, 850);
  assert.match(result.details, /S9 · From station → To station/);
  assert.match(result.details, /10:15/);
});

test("does not substitute walking, a cancelled trip or a route with no matching itinerary", () => {
  const cancelled = journey();
  cancelled.itineraries[0].legs[0].cancelled = true;
  for (const data of [
    cancelled,
    journey("WALK"),
    { ...journey(), itineraries: [] },
  ]) {
    assert.equal(parseTransit(data, stops), null);
  }
  assert.equal(parseTransit({ ...journey(), direct: [] }, stops, "auto"), null);
  const valid = journey();
  valid.itineraries.unshift(cancelled.itineraries[0]);
  assert.equal(parseTransit(valid, stops).duration, 850);
});

test("malformed, swapped or wrong-mode replies fail distinctly from an empty result", () => {
  const path = journey("WALK");
  path.direct[0].legs[0].legGeometry.points += "_";
  const distance = journey("WALK");
  delete distance.direct[0].legs[0].distance;
  const duration = journey("WALK");
  duration.direct[0].duration = NaN;
  const point = journey("WALK");
  point.direct[0].legs[0].to = { lat: 40, lon: -23 };
  for (const data of [
    path,
    distance,
    duration,
    point,
    journey("CAR"),
    {},
    { ...journey("WALK"), from: locations[1] },
  ]) {
    assert.throws(() => parseTransit(data, stops, "pedestrian"));
  }
});

test("validates stop count, mode and coordinates before making one bounded, user-triggered request", async (t) => {
  const signal = new AbortController().signal;
  const spy = t.mock.method(globalThis, "fetch", async () =>
    Response.json(journey("CAR")),
  );
  const run = (selected, mode = "auto") =>
    requestTransit(TRANSIT_ENDPOINT, selected, signal, mode);
  await assert.rejects(run([stops[0], ...stops]));
  await assert.rejects(run([stops[0], stops[0]]));
  await assert.rejects(run([{ latitude: 100, longitude: 20 }, stops[1]]));
  await assert.rejects(run(stops, "rental"));
  await assert.rejects(
    requestTransit("https://user:password@host.example/api", stops, signal),
  );
  assert.equal(spy.mock.callCount(), 0);
  assert.equal((await run(stops)).distance, 10.821);
  await assert.rejects(run(stops), /wait/);
  assert.equal(spy.mock.callCount(), 1);
  const [url, options] = spy.mock.calls[0].arguments;
  assert.equal(url.origin, "https://api.transitous.org");
  assert.equal(url.pathname, "/api/v6/plan");
  assert.equal(url.searchParams.get("directModes"), "CAR");
  assert.equal(url.searchParams.get("transitModes"), "");
  assert(!url.href.includes("Private"));
  assert.equal(options.credentials, "omit");
  assert.equal(options.redirect, "error");
  assert.equal(options.cache, "no-store");
  assert.equal(options.signal.aborted, false);
});

test("exposes valid alternative departures from the same MOTIS reply without extra queries", () => {
  const data = journey();
  const [first] = data.itineraries;
  const later = structuredClone(first);
  later.legs[0].startTime = "2026-02-03T10:35:00Z";
  later.duration = 960;
  data.itineraries.push(first, { duration: -1 }, later);
  const route = parseTransit(data, stops);
  assert.equal(route.alternatives.length, 1);
  assert.match(route.alternatives[0].details, /10:35/);
  assert.equal(route.alternatives[0].duration, 960);
});
