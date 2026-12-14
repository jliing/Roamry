import { test } from "node:test";
import assert from "node:assert/strict";
import { addDays, scheduleDay } from "./day-schedule.mjs";

const stop = (id, hours, must = false) =>
  Object.freeze({
    id,
    latitude: 0,
    longitude: id / 100,
    details: { hours },
    must,
  });
const start = stop(0),
  a = stop(1, "24/7"),
  b = stop(2),
  c = stop(3);
const base = { date: "2026-12-14", start, visits: Object.freeze([a, b, c]) };
const minutes = (n) => () => 60 * n;
const visitEvents = (day) => day.events.filter((e) => e.kind === "visit");

test("destination civil dates cross leap days, months and local clock changes", () => {
  assert.equal(addDays("2028-02-28", 1), "2028-02-29");
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addDays("2026-03-08", 1), "2026-03-09");
  assert.throws(() => addDays("2026-02-29", 0), RangeError);
  assert.throws(() => addDays("2026-10-05", 0.5), RangeError);
});

test("directed costs choose different paths for a hotel return and a one-way day", () => {
  const matrix = [
    [0, 120, 180],
    [60, 0, 120],
    [900, 60, 0],
  ];
  const input = {
    ...base,
    visits: [a, b],
    seconds: (p, q) => matrix[p.id][q.id],
  };
  const one = scheduleDay(input);
  assert.deepEqual(one.visits, [a, b]);
  const loop = scheduleDay({ ...input, roundTrip: true });
  assert.deepEqual(loop.visits, [b, a]);
  assert.deepEqual(
    visitEvents(loop).map((e) => e.travel),
    [3, 1],
  );
  assert.equal(loop.events.at(-1).travel, 1);
  assert.equal(loop.events.at(-1).kind, "return");
  assert.equal(loop.events.at(-1).place, start);
  assert.deepEqual(
    scheduleDay({ ...input, roundTrip: true, keepOrder: true }).visits,
    [a, b],
  );
});

test("a visit must fit fully inside one date-specific window including directed travel", () => {
  const split = stop(2, "Mo-Fr 09:00-10:00,13:00-15:00; Sa,Su off");
  const closed = stop(3, "24/7; 2026 Dec 14 off", true);
  const morning = stop(1, "Fr-Tu 09:00-10:10");
  const day = scheduleDay({
    ...base,
    visits: [split, morning, closed],
    seconds: minutes(10),
  });
  assert.deepEqual(day.visits, [morning, split]);
  assert.deepEqual(day.omitted, [closed]);
  assert.deepEqual(
    visitEvents(day).map((e) => [e.at, e.hours]),
    [
      [550, "matched"],
      [780, "matched"],
    ],
  );
  assert.deepEqual(
    day.events.filter((e) => !e.place).map((e) => e.kind),
    ["rest", "meal"],
  );
  assert.ok(day.events.filter((e) => !e.place).every((e) => e.travel === null));
  assert.deepEqual(
    scheduleDay({ ...base, visits: [morning], seconds: () => 601 }).omitted,
    [morning],
  );
});

test("unknown syntax never certifies hours or invents an opening time", () => {
  for (const hours of [
    undefined,
    "Mo-Sa 08:00-18:00; PH off",
    "Mo 21:00-01:00",
    "25:00-27:00",
    "09:00-10:60",
    "Su off",
    "sunrise-sunset",
  ]) {
    const day = scheduleDay({
      ...base,
      visits: [stop(1, hours)],
      seconds: minutes(5),
    });
    assert.equal(visitEvents(day)[0].hours, "unknown");
  }
});

test("without a matrix retain only possible visits, omit exact times and keep source identity", () => {
  const closed = stop(3, "Tu-Su 08:00-21:00");
  const input = { ...base, visits: [b, a, closed], roundTrip: true };
  const day = scheduleDay(input);
  assert.deepEqual(day.omitted, [closed]);
  assert.deepEqual(day.visits, [b, a]); // Equal loop length preserves original order.
  assert.deepEqual(
    visitEvents(day).map((e) => e.hours),
    ["unknown", "pending"],
  );
  assert.ok(day.events.every((e) => e.at === null && e.travel === null));
  assert.deepEqual(scheduleDay({ ...input, roundTrip: false }).visits, [a, b]);
  assert.deepEqual(scheduleDay({ ...base, visits: [closed] }), {
    visits: [],
    events: [],
    omitted: [closed],
  });
});

test("must visits outrank optional stops, without overriding closures or neglecting breaks", () => {
  const required = stop(3, "09:00-10:10", true);
  const early = stop(1, "09:00-10:15");
  const after = stop(2, "10:00-11:30");
  const day = scheduleDay({
    ...base,
    visits: [early, after, required],
    seconds: minutes(5),
  });
  assert.deepEqual(day.visits, [required, after]);
  assert.deepEqual(day.omitted, [early]);
  assert.equal(day.events.find((e) => e.kind === "meal").minutes, 45);
  assert.equal(day.events.find((e) => e.kind === "rest").minutes, 15);
  assert.deepEqual(
    scheduleDay({
      ...base,
      visits: [required],
      pace: "slow",
      seconds: minutes(5),
    }).omitted,
    [required],
  );
  assert.equal(
    visitEvents(scheduleDay({ ...base, pace: "fast" }))[0].minutes,
    45,
  );
});

test("end-of-day limit accounts for returning to lodging and both breaks", () => {
  const late = stop(1, "19:50-21:00");
  const input = { ...base, visits: [a, late], seconds: minutes(11) };
  assert.deepEqual(scheduleDay(input).visits, [a, late]);
  assert.deepEqual(scheduleDay({ ...input, roundTrip: true }).omitted, [late]);
  const veryLate = stop(1, "20:00-21:00");
  assert.deepEqual(scheduleDay({ ...base, visits: [veryLate] }).omitted, [
    veryLate,
  ]);
});

test("invalid time costs, oversized inputs and unsupported pace fail safely", () => {
  for (const value of [0, NaN, Infinity, -4, null])
    assert.throws(
      () => scheduleDay({ ...base, seconds: () => value }),
      RangeError,
    );
  assert.throws(
    () => scheduleDay({ ...base, visits: [a, b, c, stop(4)] }),
    RangeError,
  );
  assert.throws(() => scheduleDay({ ...base, pace: "x" }), RangeError);
});

test("manual route legs cannot price an uncalculated shortcut", () => {
  const closed = stop(2, "off");
  const legs = new Map([
    [start, a],
    [a, closed],
    [closed, c],
    [c, start],
  ]);
  const input = {
    ...base,
    visits: [a, closed, c],
    keepOrder: true,
    seconds: (p, q) => (legs.get(p) === q ? 300 : Infinity),
  };
  assert.deepEqual(scheduleDay(input).visits, [a]);
  assert.deepEqual(scheduleDay({ ...input, roundTrip: true }).visits, []);
  const open = stop(2, "24/7");
  legs.set(a, open).set(open, c);
  assert.deepEqual(
    scheduleDay({ ...input, roundTrip: true, visits: [a, open, c] }).visits,
    [a, open, c],
  );
});
