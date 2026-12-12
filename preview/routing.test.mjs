import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { normalizeRouteEndpoint, parseRoute } from "./routing.mjs";
import {
  coordinates,
  encodeShape,
  fixtureTrip,
  locations,
} from "./tests/routing-fixture.mjs";

const stops = locations.map(({ lat, lon }) => ({
  latitude: lat,
  longitude: lon,
}));

test("the dated Kuala Lumpur route retains the Valhalla geometry and estimates", () => {
  const saved = JSON.parse(
    readFileSync(new URL("./kuala-lumpur-route.json", import.meta.url)),
  );
  const result = parseRoute(
    saved.trip,
    [
      { latitude: 3.1412, longitude: 101.68653 },
      { latitude: 3.10726, longitude: 101.60671 },
    ],
    "auto",
  );
  assert.equal(saved.date, "2026-12-12");
  assert.equal(saved.trip.summary.has_toll, true);
  assert.equal(result.line.coordinates.length, 426);
  assert.equal(result.distance, 14.695);
  assert.equal(result.duration, 1446.731);
});

test("routing endpoints are explicit and credential-free", () => {
  assert.equal(normalizeRouteEndpoint(undefined), null);
  assert.equal(normalizeRouteEndpoint("./api/route"), "./api/route");
  assert.equal(
    normalizeRouteEndpoint("/api/roamry/route"),
    "/api/roamry/route",
  );
  assert.equal(
    normalizeRouteEndpoint("https://route.example.com/route"),
    "https://route.example.com/route",
  );
  for (const invalid of [
    "//route.example.com/route",
    "http://route.example.com/route",
    "https://user:password@route.example.com/route",
    "https://route.example.com/route?key=value",
    "https://valhalla1.openstreetmap.de./route",
  ])
    assert.throws(() => normalizeRouteEndpoint(invalid));
});

test("uses validated Valhalla estimates and decodes native polyline6 to GeoJSON", () => {
  assert.deepEqual(parseRoute(fixtureTrip(), stops, "auto"), {
    provider: "Valhalla",
    legs: [{ distance: 11.752, duration: 1686 }],
    estimatedDistance: false,
    distance: 11.752,
    duration: 1686,
    mode: "auto",
    line: { type: "LineString", coordinates },
  });
});

test("rejects malformed data, a different mode, or a route inconsistent with the stops", () => {
  const wrongLocation = fixtureTrip();
  wrongLocation.locations[0].lat = 40;
  const brokenShape = fixtureTrip();
  brokenShape.legs[0].shape += "_";
  const misshapen = fixtureTrip();
  misshapen.legs[0].shape = "??_ibE?_ibE?";
  for (const invalid of [
    wrongLocation,
    brokenShape,
    misshapen,
    { ...fixtureTrip(), units: "miles" },
  ]) {
    assert.throws(() => parseRoute(invalid, stops, "auto"));
  }
  assert.throws(() => parseRoute(fixtureTrip(), stops, "pedestrian"));
});

test("Valhalla multi-stop replies must respect ordered endpoints, leg metrics and totals", () => {
  const trip = fixtureTrip();
  const middle = { latitude: coordinates[1][1], longitude: coordinates[1][0] };
  const order = [stops[0], middle, stops[1]];
  trip.locations.splice(1, 0, { lat: middle.latitude, lon: middle.longitude });
  trip.legs = [0, 1].map((i) => ({
    shape: encodeShape(coordinates.slice(i, i + 2)),
    summary: { length: 5.876, time: 843 },
    maneuvers: [{ travel_mode: "drive" }],
  }));
  const result = parseRoute(trip, order, "auto");
  assert.equal(result.line.type, "MultiLineString");
  assert.equal(result.legs.length, 2);
  assert.equal(result.duration, 1686);
  assert.deepEqual(result.line.coordinates[1], coordinates.slice(1));
  assert.throws(() => parseRoute(trip, order.toReversed(), "auto"));
  assert.throws(() => parseRoute(trip, [order[0], order[0], order[2]], "auto"));
  trip.legs[0].summary.length = 5;
  assert.throws(() => parseRoute(trip, order, "auto"));
});
