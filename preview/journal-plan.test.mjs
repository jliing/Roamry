import assert from "node:assert/strict";
import test from "node:test";
import { mapLayout, shareText, snapshotPlan, totals } from "./journal-plan.mjs";
import { bookCopy } from "./journal-copy.mjs";

const start = { label: "Private base", latitude: 10, longitude: 179.99 };
const place = {
  label: "Gallery",
  latitude: 10,
  longitude: -179.99,
  provider: "Overpass",
};
const plan = {
  center: start,
  destination: { ...start, label: "Private address" },
  mode: "bicycle",
  date: "2028-02-29",
  budgetAmount: 100,
  companions: "Private party",
  diet: "Private diet",
  schedules: [
    {
      events: [
        { kind: "meal", minutes: 45, at: null },
        { kind: "visit", place, minutes: 60, travel: null, at: null },
        { kind: "return", place: start, minutes: 0, travel: null, at: null },
      ],
    },
    { events: [] },
  ],
};

test("snapshot keeps dated breaks, unknown travel and no personal planner preferences", () => {
  const saved = snapshotPlan(plan);
  assert.deepEqual(
    saved.days.map((d) => d.date),
    ["2028-02-29", "2028-03-01"],
  );
  assert.equal(saved.days[0].stops[1].minutes, null);
  assert.deepEqual(saved.days[0].breaks, [
    { kind: "meal", minutes: 45, after: 0, start: null },
  ]);
  assert.doesNotMatch(JSON.stringify(saved), /Private party|diet|budget/);
  assert.equal(snapshotPlan({ ...plan, schedules: [{ events: [] }] }), null);
  for (const t of Object.values(bookCopy)) {
    const text = shareText(saved, t);
    assert.match(text, /Gallery/);
    assert.doesNotMatch(text, /Private|179|2028-03-01/);
  }
});

test("offline map preserves split route geometry, date line and point-only fallback", () => {
  const day = snapshotPlan(plan).days[0];
  assert.deepEqual(mapLayout(day).paths, []);
  const geometry = {
    type: "MultiLineString",
    coordinates: [
      [
        [179.99, 10],
        [179.999, 10],
      ],
      [
        [-179.999, 10],
        [-179.99, 10],
      ],
    ],
  };
  const { paths, points } = mapLayout({ ...day, geometry });
  assert.equal(paths.length, 2);
  assert.deepEqual(points[0], points.at(-1));
  assert.deepEqual(paths[0][0], points[0]);
  assert.deepEqual(paths[1][1], points[1]);
  assert.ok(paths[0][1][0] < paths[1][0][0]);
  assert.deepEqual(mapLayout({ stops: [start] }).points, [[180, 82]]);
});

test("statistics count unique explicit visits, not future itinerary destinations", () => {
  const row = {
    date: plan.date,
    city: " Paris ",
    country: "France",
    photos: ["a"],
    plan,
  };
  assert.deepEqual(
    totals([
      row,
      { ...row, city: "PARIS", country: "france" },
      { ...row, city: "", country: "", photos: [] },
    ]),
    { days: 1, cities: 1, countries: 1, images: 2 },
  );
});
