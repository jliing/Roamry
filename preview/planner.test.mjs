import { test } from "node:test";
import assert from "node:assert/strict";
import {
  explanationStyle,
  lookupPlan,
  allowance,
  regenerateDay,
  editedDay,
  withRoute,
} from "./planner-engine.mjs";
const signal = new AbortController().signal;
test("device explanations never supply facts, and unavailable AI never downloads", async () => {
  let raw = '"detailed"',
    destroyed = 0;
  const model = {
    availability: async () => "available",
    create: async () => ({
      prompt: async () => raw,
      destroy: () => destroyed++,
    }),
  };
  assert.equal(await explanationStyle(model, signal), "detailed");
  for (raw of [
    '"invent a restaurant"',
    '{"price": 0}',
    "not json",
    '["brief"]',
  ])
    await assert.rejects(explanationStyle(model, signal));
  assert.equal(destroyed, 5);
  for (const unavailable of [
    undefined,
    { ...model, availability: async () => "downloadable" },
  ])
    await assert.rejects(explanationStyle(unavailable, signal), /unavailable/);
  assert.equal(destroyed, 5);
});

const form = {
  center: { latitude: 3, longitude: 101 },
  interests: ["cafes", "outdoors"],
  days: 2,
  budget: "standard",
  mode: "bicycle",
};
test("returns verified stop records for available categories, including sparse days", async () => {
  const signal = new AbortController().signal;
  const source = "https://www.openstreetmap.org/node/1";
  const stop = {
    label: "test",
    provider: "Overpass",
    details: { names: [], price: "", hours: "" },
    id: "osm:node:1",
    source,
    latitude: 3.001,
    longitude: 101.002,
  };
  const plan = await lookupPlan(
    form,
    async (center, category) => {
      if (category === "cafes") throw new Error("unavailable");
      assert.deepEqual(center, form.center);
      return [stop];
    },
    signal,
  );
  assert.equal(plan.partial, true);
  assert.equal(plan.mode, "bicycle");
  assert.deepEqual(plan.visits, [[{ ...stop, category: "outdoors" }], []]);
});

test("empty results are distinct from provider failures and interrupted requests", async () => {
  const controller = new AbortController();
  const lookup = (finder) => lookupPlan(form, finder, controller.signal);
  assert.equal(await lookup(async () => []), null);
  await assert.rejects(
    lookup(async () => {
      throw new Error("failure");
    }),
    /unavailable/,
  );
  let requests = 0;
  await assert.rejects(
    lookup(async () => {
      requests++;
      controller.abort();
      return [];
    }),
    { name: "AbortError" },
  );
  assert.equal(requests, 1);
});
const place = (id, hours = "") => ({
  id: "osm:node:" + id,
  source: "https://www.openstreetmap.org/node/" + id,
  provider: "Overpass",
  category: "cafes",
  label: "Record " + id,
  latitude: 3 + id / 1000,
  longitude: 101,
  details: { names: [], hours },
});
const twoDays = {
  ...form,
  interests: ["cafes"],
  date: "2026-12-14",
  roundTrip: true,
};
const records = Array.from({ length: 8 }, (_, i) => place(i + 1));
test("reject missing provenance, wrong IDs, unsafe links and duplicate records", async () => {
  const bad = [
    { ...place(2), source: "javascript:alert(1)" },
    { ...place(4), source: place(2).source },
    { ...place(5), provider: "LLM" },
    null,
  ];
  assert.equal(await lookupPlan(twoDays, async () => bad, signal), null);
  const x = await lookupPlan(
    twoDays,
    async () => [...bad, place(7), place(7)],
    signal,
  );
  assert.deepEqual(
    x.visits.flat().map((p) => p.id),
    [place(7).id],
  );
});
test("a required place is assigned to an open day and an infeasible one stays visible as unscheduled", async () => {
  const must = [place(9, "Tu 10:00-18:00"), place(10, "off")];
  const x = await lookupPlan({ ...twoDays, must }, async () => records, signal);
  assert.equal(x.visits[1].filter((p) => p.must)[0].id, must[0].id);
  assert.equal(x.visits.flat().filter((p) => p.must).length, 1);
  assert.equal(x.must.length, 2);
  const repeat = await regenerateDay(x, 1, null, signal);
  assert.equal(repeat.visits.filter((p) => p.must)[0].id, must[0].id);
  assert.ok(
    repeat.visits.every((v) => !x.visits[0].some((p) => p.id === v.id)),
  );
});
test("directed matrix, exact return estimates and stale mode/order after edits", async () => {
  const x = await lookupPlan(
    { ...twoDays, days: 1 },
    async () => records.slice(0, 2),
    signal,
    async ([start, a, b], mode) => {
      assert.equal(mode, form.mode);
      return (p, q) =>
        p === start && q === a ? 900 : p === b && q === start ? 1000 : 120;
    },
  );
  assert.deepEqual(
    x.visits[0].map((p) => p.id),
    [place(2).id, place(1).id],
  );
  assert.equal(x.schedules[0].kind, "matrix");
  const route = [x.center, ...x.visits[0], x.center];
  const legs = [72, 107, 184].map((duration) => ({ duration }));
  assert.equal(withRoute(x, 0, route, "auto", legs), undefined);
  assert.equal(withRoute(x, 0, route.toReversed(), form.mode, legs), undefined);
  assert.deepEqual(
    withRoute(x, 0, route, form.mode, legs)
      .events.filter((e) => e.place)
      .map((e) => e.travel),
    [2, 2, 4],
  );
  assert.equal(
    withRoute(
      x,
      0,
      route,
      form.mode,
      legs.map(() => ({ duration: 50000 })),
    ),
    null,
  );
  const reordered = editedDay(x, 0, x.visits[0].toReversed());
  assert.equal(reordered.events.find((e) => e.place).travel, 15);
});
test("matrix failure stops further requests, leaves times unknown, preserves deterministic order", async () => {
  let calls = 0;
  const x = await lookupPlan(
    twoDays,
    async () => records,
    signal,
    async () => {
      calls++;
      throw Error("offline");
    },
  );
  const y = await lookupPlan(twoDays, async () => records, signal);
  assert.equal(calls, 1);
  assert.deepEqual(x.visits, y.visits);
  assert.ok(
    x.schedules
      .flatMap((s) => s.events)
      .every((e) => e.travel === null && e.at === null),
  );
  const route = [x.center, ...x.visits[0], x.center];
  x.schedules[0] = withRoute(
    x,
    0,
    route,
    form.mode,
    route.slice(1).map(() => ({ duration: 400 })),
  );
  assert.equal(x.schedules[0].kind, "route");
  assert.equal(editedDay(x, 0, x.visits[0].slice(1)).kind, "local");
});
test("allowance is a division of stated budget, never an inferred cost", () => {
  assert.equal(allowance("480", 2, 2), 120);
  assert.equal(allowance("100", 3, 1), 33.33);
  for (const x of ["", Infinity, "abc", -5])
    assert.equal(allowance(x, 2, 4), null);
});
