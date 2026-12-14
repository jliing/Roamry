import assert from "node:assert/strict";
import { test } from "node:test";
import {
  hotelTrip,
  matrixConfig,
  orderByTime,
  readTimes,
  reorderStops,
} from "./route-order.mjs";
import { normalizeRouteEndpoint, parseRouteOptions } from "./routing.mjs";
import { fixtureTrip, locations } from "./tests/routing-fixture.mjs";

const [hotel, a, b, c, d, e, f] = Array.from({ length: 7 }, (_, id) => ({
  latitude: 3,
  longitude: 100 + id,
  label: "Private name",
  id,
}));
const stops = [hotel, a, b, hotel];
const rows = [
  [0, 1, 4],
  [1, 0, 2],
  [30, 2, 0],
];
function response() {
  return {
    sources_to_targets: rows.map((row, from_index) =>
      row.map((time, to_index) => ({ time, from_index, to_index })),
    ),
  };
}
const route = "/api/route";
const matrix = "/api/sources_to_targets";
const run = (
  signal = new AbortController().signal,
  endpoint = matrix,
  mode = "bicycle",
) => orderByTime(route, endpoint, stops, mode, signal);

test("hotel loops preserve visits and never discard stops to fit a limit", () => {
  assert.deepEqual(hotelTrip(hotel, [a, null]), [hotel, a, hotel]);
  assert.deepEqual(hotelTrip(hotel, [hotel, a, b]), stops);
  assert.deepEqual(hotelTrip(c, stops), [c, a, b, c]);
  assert.deepEqual(hotelTrip(hotel, [a, b, c, d, e]), [
    hotel,
    a,
    b,
    c,
    d,
    e,
    hotel,
  ]);
  assert.equal(hotelTrip(hotel, [a, b, c, d, e, f]), null);
  assert.equal(hotelTrip(hotel, [hotel, null]), null);
});
test("directed costs include the return leg, preserve endpoints and break ties in input order", () => {
  const input = Object.freeze(stops);
  assert.deepEqual(
    reorderStops(input, (u, v) => rows[u.id][v.id]),
    { stops: [hotel, b, a, hotel], cost: 7 },
  );
  assert.deepEqual(reorderStops([hotel, b, a, c], () => 1).stops, [
    hotel,
    b,
    a,
    c,
  ]);
  assert.deepEqual(reorderStops([hotel, a, b, c, d, e, f], () => 1).stops, [
    hotel,
    a,
    b,
    c,
    d,
    e,
    f,
  ]);
  assert.throws(() => reorderStops([hotel, a, a, c], () => 1));
});
test("invalid, missing or unreachable cells cannot silently become free travel", () => {
  for (const value of [null, undefined, false, "0", 0, -1, Infinity, NaN]) {
    const data = response();
    data.sources_to_targets[1][0].time = value;
    assert.throws(() => readTimes(data, 3));
  }
  for (const modify of [
    (row) => row.pop(),
    (row) => row.reverse(),
    (row) => {
      row[1].time = 4;
    },
  ]) {
    const data = response();
    modify(data.sources_to_targets[1]);
    assert.throws(() => readTimes(data, 3));
  }
  assert.throws(() => readTimes({}, 3));
});
test("matrix requires explicit same-origin sibling endpoints and no public fallback", async (t) => {
  const spy = t.mock.method(globalThis, "fetch", () => {
    throw Error("network");
  });
  assert.equal(matrixConfig(route, ""), null);
  assert.equal(matrixConfig(route, matrix), matrix);
  for (const url of [
    null,
    "/elsewhere/sources_to_targets",
    "https://api.transitous.org/api/v6/plan",
    "//remote/sources_to_targets",
    "/api/sources_to_targets?key=secret",
  ])
    await assert.rejects(run(undefined, url));
  for (const url of [
    "https://valhalla1.openstreetmap.de/route",
    "https://router.project-osrm.org/route",
    "https://api.transitous.org/api/v6/plan",
  ])
    assert.throws(() => normalizeRouteEndpoint(url));
  await assert.rejects(run(AbortSignal.abort()));
  await assert.rejects(run(undefined, matrix, "transit"));
  assert.equal(spy.mock.callCount(), 0);
});
test("one operator request omits personal labels, deduplicates the hotel and returns only the order and cost", async (t) => {
  const spy = t.mock.method(globalThis, "fetch", async () =>
    Response.json(response()),
  );
  assert.deepEqual(await run(), { stops: [hotel, b, a, hotel], cost: 7 });
  assert.equal(spy.mock.callCount(), 1);
  const [url, options] = spy.mock.calls[0].arguments;
  assert.equal(url, matrix);
  assert.equal(options.credentials, "omit");
  assert.equal(options.redirect, "error");
  assert.equal(options.mode, "same-origin");
  const body = JSON.parse(options.body);
  assert.equal(body.costing, "bicycle");
  assert.deepEqual(body.sources, body.targets);
  assert.deepEqual(
    body.sources,
    [hotel, a, b].map(({ latitude: lat, longitude: lon }) => ({ lat, lon })),
  );
});
test("matrix errors and stale responses never retry, change the itinerary or generate a route", async (t) => {
  const controller = new AbortController();
  const spy = t.mock.method(
    globalThis,
    "fetch",
    async () => new Response(null, { status: 429 }),
  );
  await assert.rejects(run());
  spy.mock.mockImplementation(async () => {
    controller.abort();
    return Response.json(response());
  });
  await assert.rejects(run(controller.signal));
  assert.equal(spy.mock.callCount(), 2);
  assert.deepEqual(stops, [hotel, a, b, hotel]);
});
test("a malformed or duplicate alternate never replaces the primary road geometry", () => {
  const pts = locations.map(({ lat, lon }) => ({
    latitude: lat,
    longitude: lon,
  }));
  const main = fixtureTrip();
  const result = parseRouteOptions(
    { trip: main, alternates: [{ trip: fixtureTrip() }, { trip: {} }] },
    pts,
    "auto",
  );
  assert.equal(result.alternatives, undefined);
  assert.equal(result.distance, main.summary.length);
  assert.throws(() =>
    parseRouteOptions({ trip: {}, alternates: [{ trip: main }] }, pts, "auto"),
  );
});
