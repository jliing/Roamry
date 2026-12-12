import assert from "node:assert/strict";
import { test } from "node:test";
import { makeDays, optimize } from "./planner-order.mjs";

const center = { latitude: 0, longitude: 0 };
const stop = (id, longitude) =>
  Object.freeze({ id, label: id, latitude: 0, longitude });
const ids = (places) => places.map((p) => p.id);

test("orders a day from the selected center by comparing every permutation, without mutating the input", () => {
  const places = Object.freeze([
    stop("a", 0.001),
    stop("b", -0.0015),
    stop("c", 0.0021),
  ]);
  assert.deepEqual(ids(optimize(center, places)), ["b", "a", "c"]);
  assert.deepEqual(ids(places), ["a", "b", "c"]);
  assert.throws(() => optimize(center, [...places, places[0]]), RangeError);
  assert.throws(() => optimize(center, [stop("bad", 181)]), RangeError);
});

test("rejects bad records, repeats, excluded and origin stops and never fills gaps with guesses", () => {
  const valid = stop("ok", 0.001);
  const pool = [
    null,
    {},
    stop("origin", 0),
    valid,
    stop("ok", 0.002),
    stop("same", 0.001),
    stop("skip", 0.003),
    stop("invalid", NaN),
    { ...stop("bad", 0.004), source: "javascript:alert(1)" },
  ];
  const days = makeDays(center, [pool], 3, "pedestrian", "standard", ["skip"]);
  assert.deepEqual(days, [[valid], [], []]);
  assert.throws(() => makeDays(center, [], 8), RangeError);
  assert.throws(() => makeDays({ ...center, latitude: 95 }, [], 1), RangeError);
});

test("shares sparse results across days and groups neighbouring stops", () => {
  const pool = [
    stop("a", 0.001),
    stop("b", -0.0011),
    stop("c", 0.0012),
    stop("d", -0.0013),
  ];
  assert.deepEqual(makeDays(center, [pool], 3, "auto", "standard").map(ids), [
    ["a", "c"],
    ["b"],
    ["d"],
  ]);
});

test("low budget limits stops, flexible gives more weight to different interests, walking favours proximity", () => {
  const pools = [
    [stop("a", 0.001), stop("b", 0.0011), stop("c", 0.0012)],
    [stop("d", 0.007)],
  ];
  const plan = (mode, budget) =>
    ids(makeDays(center, pools, 1, mode, budget)[0]);
  assert.deepEqual(plan("auto", "low"), ["a", "b"]);
  assert.deepEqual(plan("pedestrian", "standard"), ["a", "b", "c"]);
  assert.deepEqual(plan("auto", "flexible"), ["a", "c", "d"]);
  assert.deepEqual(plan("auto", "standard"), ["a", "b", "d"]);
});

test("uses the shorter arc across the antimeridian", () => {
  const start = { ...center, longitude: 180 };
  const places = [
    stop("far", 179.996),
    stop("near", -179.999),
    stop("origin", -180),
  ];
  assert.deepEqual(makeDays(start, [places], 1, "bicycle", "low").map(ids), [
    ["near", "far"],
  ]);
});
