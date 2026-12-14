import { separation } from "./planner-order.mjs";

const DAY_START = 9 * 60,
  DAY_END = 21 * 60;
const week = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const months = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");

// UTC is used only for civil calendar arithmetic, independent of the browser's
// timezone. The appointment clock always refers to the destination's local day.
export function addDays(date, delta) {
  if (!/^\d{4}-\d\d-\d\d$/.test(date) || !Number.isInteger(delta))
    throw new RangeError("Invalid trip date");
  const value = new Date(date + "T00:00:00Z");
  if (value.toISOString().slice(0, 10) !== date)
    throw new RangeError("Invalid trip date");
  value.setUTCDate(value.getUTCDate() + delta);
  const iso = value.toISOString();
  if (iso[10] !== "T") throw new RangeError("Invalid trip date");
  return iso.slice(0, 10);
}

function applies(selector, date) {
  if (!selector) return true;
  const special = /^(\d{4}) ([A-Z][a-z]{2}) (\d{1,2})$/.exec(selector);
  if (special) {
    const month = String(months.indexOf(special[2]) + 1).padStart(2, "0");
    const key = special[1] + "-" + month + "-" + special[3].padStart(2, "0");
    try {
      return addDays(key, 0) === date;
    } catch {
      return null;
    }
  }
  const weekday = new Date(date + "T00:00:00Z").getUTCDay();
  let includes = false;
  for (const term of selector.split(",")) {
    const [start, end = start, ...rest] = term.split("-");
    const a = week.indexOf(start),
      b = week.indexOf(end);
    if (a < 0 || b < 0 || rest.length) return null;
    if (a <= b ? a <= weekday && weekday <= b : weekday >= a || weekday <= b)
      includes = true;
  }
  return includes;
}

// Only claim a match if the entire opening_hours expression is understood.
// Unknown syntax (e.g. holiday exceptions, overnight spans) invalidates even
// an apparently usable first rule. Later matching rules override earlier ones.
function intervals(value, date) {
  if (typeof value !== "string" || !value.trim() || value.length > 500)
    return null;
  let slots = null,
    hasOpen = false;
  for (const rule of value.trim().split(/\s*;\s*/)) {
    const match =
      /^(?:(.+?) )?(off|closed|24\/7|\d\d:\d\d-\d\d:\d\d(?:,\s*\d\d:\d\d-\d\d:\d\d)*)$/.exec(
        rule,
      );
    if (!match) return null;
    const [, selector, span] = match;
    const active = applies(selector, date);
    if (active === null) return null;
    const periods = [];
    if (span === "24/7") periods.push([0, 1440]);
    else if (!["off", "closed"].includes(span)) {
      for (const interval of span.split(/,\s*/)) {
        const [h, m, H, M] = interval.split(/[:-]/).map(Number);
        const from = h * 60 + m,
          to = H * 60 + M;
        if (
          m >= 60 ||
          M >= 60 ||
          to > 1440 ||
          from >= to ||
          from < (periods.at(-1)?.[1] ?? 0)
        )
          return null;
        periods.push([from, to]);
      }
    }
    if (periods.length) hasOpen = true;
    if (active) slots = periods;
  }
  // An off-only rule cannot establish the hours of unrelated days.
  return slots ?? (hasOpen ? [] : null);
}

function* orders(items, keepOrder) {
  yield [];
  for (const [i, item] of items.entries()) {
    const rest = keepOrder
      ? items.slice(i + 1)
      : items.filter((_, j) => i !== j);
    for (const tail of orders(rest, keepOrder)) yield [item, ...tail];
  }
}

function better(a, b) {
  if (!b) return true;
  if (a.must !== b.must) return a.must > b.must;
  if (a.visits.length !== b.visits.length)
    return a.visits.length > b.visits.length;
  if (a.cost !== b.cost) return a.cost < b.cost;
  if (a.wait !== b.wait) return a.wait < b.wait;
  return a.adjacent < b.adjacent;
}

export function scheduleDay({
  date,
  start,
  visits,
  roundTrip = false,
  pace = "normal",
  seconds,
  keepOrder = false,
}) {
  addDays(date, 0);
  if (visits.length > 3 || !["slow", "normal", "fast"].includes(pace))
    throw new RangeError("Invalid day preferences");
  const dwell = { slow: 90, normal: 60, fast: 45 }[pace];
  const windows = new Map(
    visits.map((p) => [p, intervals(p.details?.hours, date)]),
  );
  const clock = (time) => (seconds ? time : null);
  function evaluate(path, steps) {
    let now = DAY_START,
      previous = start,
      cost = 0,
      wait = 0;
    const events = [];
    for (const step of steps) {
      const { kind, place, minutes } = step;
      let travel = null,
        hours;
      if (place) {
        const effort = seconds
          ? seconds(previous, place)
          : separation(previous, place);
        // An edited route can have measured legs only for consecutive stops.
        // Never use a missing shortcut to salvage an infeasible hand-picked day.
        if (keepOrder && seconds && effort === Infinity) return;
        if (!Number.isFinite(effort) || effort <= 0)
          throw RangeError("Invalid travel cost");
        cost += effort;
        // With no matrix, now is only a lower bound for ruling out infeasible
        // windows. Neither arrivals nor travel durations are exposed.
        if (seconds) {
          travel = Math.ceil(effort / 60);
          now += travel;
        }
        previous = place;
      }
      if (kind === "visit") {
        const ranges = windows.get(place);
        if (ranges) {
          const fit = ranges.find(
            ([from, to]) => Math.max(now, from) + minutes <= to,
          );
          if (!fit) return;
          wait += Math.max(0, fit[0] - now);
          now = Math.max(now, fit[0]);
          hours = seconds ? "matched" : "pending";
        } else hours = "unknown";
      }
      if (kind === "meal") {
        if (now > 14 * 60 + 30) return;
        wait += Math.max(0, 11 * 60 + 30 - now);
        now = Math.max(now, 11 * 60 + 30);
      }
      events.push({
        ...step,
        at: clock(now),
        travel,
        ...(hours ? { hours } : {}),
      });
      now += minutes;
      if (now > DAY_END) return;
    }
    return {
      visits: path,
      events,
      wait,
      cost,
      must: path.filter((p) => p.must === true).length,
      adjacent: Number(
        Math.abs(
          steps.findIndex((s) => s.kind === "meal") -
            steps.findIndex((s) => s.kind === "rest"),
        ) === 1,
      ),
    };
  }

  let best;
  for (const path of orders(visits, keepOrder)) {
    if (!path.length) continue;
    // At most 15 non-empty visit sequences. Search break positions too so a
    // fixed lunch placement cannot needlessly disqualify a narrow time window.
    for (let rest = 1; rest <= path.length; rest++) {
      const base = path.map((place) => ({
        kind: "visit",
        place,
        minutes: dwell,
      }));
      base.splice(rest, 0, { kind: "rest", minutes: 15 });
      for (let meal = base.length; meal >= 0; meal--) {
        const steps = base.slice();
        steps.splice(meal, 0, { kind: "meal", minutes: 45 });
        if (roundTrip) steps.push({ kind: "return", place: start, minutes: 0 });
        const result = evaluate(path, steps);
        if (result && better(result, best)) best = result;
      }
    }
  }
  const chosen = best?.visits ?? [];
  return {
    visits: chosen,
    events: best?.events ?? [],
    omitted: visits.filter((p) => !chosen.includes(p)),
  };
}
