// Read only real, local outputs from scripts/roamry-benchmark.py. No network.
import { scheduleDay } from "../day-schedule.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseRouteOptions } from "../routing.mjs";
import { readTimes, reorderStops } from "../route-order.mjs";

const dir = process.argv[2];
if (!dir) throw new Error("Pass the benchmark output directory");
const load = (name) =>
  JSON.parse(readFileSync(join(dir, name + ".json"), "utf8"));
const metrics = load("metrics");
const probes = [
  [43.73104, 7.41988],
  [43.73941, 7.4268],
  [43.73393, 7.41652],
  [43.74846, 7.43822],
].map(([latitude, longitude], i) => ({ latitude, longitude, i }));
for (const mode of ["auto", "pedestrian", "bicycle"]) {
  const data = metrics[mode];
  const times = readTimes(load(mode + "-matrix"), probes.length);
  const order = reorderStops([...probes, probes[0]], (a, b) => times[a.i][b.i]);
  assert.equal(order.stops.map((p) => "ABCD"[p.i]).join(""), data.order);
  assert.equal(order.cost, data.ordered_matrix_s);
  const day = scheduleDay({
    date: "2026-12-14",
    start: probes[0],
    visits: probes.slice(1),
    roundTrip: true,
    seconds: (a, b) => times[a.i][b.i],
  });
  assert.deepEqual(day.visits, order.stops.slice(1, -1));
  assert.deepEqual(
    day.events.filter((e) => e.place).map((e) => e.travel),
    order.stops
      .slice(1)
      .map((p, i) => Math.ceil(times[order.stops[i].i][p.i] / 60)),
  );
  const loop = parseRouteOptions(load(mode + "-loop"), order.stops, mode);
  assert.equal(loop.distance, data.route_km);
  assert.equal(loop.duration, data.route_s);
  assert.equal(loop.line.type, "MultiLineString");
  assert.equal(loop.line.coordinates.length, 4);
  const route = parseRouteOptions(
    load(mode + "-pair"),
    probes.slice(0, 2),
    mode,
  );
  assert.equal(route.alternatives?.length ?? 0, data.pair_alternatives);
  console.log(
    mode,
    data.order,
    loop.distance,
    "km",
    loop.duration,
    "s",
    data.pair_alternatives,
    "alternatives",
  );
}
