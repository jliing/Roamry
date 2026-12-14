import { addDays, scheduleDay } from "./day-schedule.mjs";
import { extractDetails } from "./poi-details.mjs";
import { validFavorite } from "./favorites.mjs";
import { makeDays, separation } from "./planner-order.mjs";
import { samePlace } from "./route-order.mjs";

const conflicts = (place, list) =>
  list.some((p) => p.id === place.id || samePlace(place, p));

export function tripDate() {
  const now = new Date();
  return new Date(now - now.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}

export function allowance(total, party, days) {
  if (
    !(Number(total) > 0) ||
    !Number.isFinite(Number(total)) ||
    !Number.isInteger(party) ||
    party < 1 ||
    !Number.isInteger(days) ||
    days < 1
  )
    return null;
  return Math.floor((Number(total) * 100) / (party * days) + 1e-8) / 100;
}

// Only records whose provider, source URL, ID and coordinates pass the
// discovery checks may become stops. A GPS pin is just a starting coordinate.
function candidate(place, category) {
  const stop = {
    ...place,
    category: place?.category || category,
    label: place?.label || place?.name,
  };
  if (!validFavorite(stop) || stop.category === "city") return null;
  // Re-validate display fields from browser-local snapshots as well as new records.
  const clean = extractDetails({
    charge: stop.details.price,
    opening_hours: stop.details.hours,
  });
  stop.details = { ...stop.details, price: clean.price, hours: clean.hours };
  return stop;
}

function options(plan, day, visits) {
  return {
    date: addDays(plan.date, day),
    start: plan.center,
    pace: plan.pace,
    roundTrip: plan.roundTrip,
    visits,
  };
}

function allocate(plan, day, used, pinned, remainingDays, previous = []) {
  const excluded = [plan.center, ...used, ...plan.must];
  const pools = plan.pools.map((pool) =>
    pool.filter((p) => !conflicts(p, excluded)),
  );
  const count = new Set(pools.flat().map((p) => p.id)).size;
  const max = plan.budget === "low" || plan.pace === "slow" ? 2 : 3;
  const size = Math.min(
    max,
    Math.max(pinned.length, Math.ceil((count + pinned.length) / remainingDays)),
  );
  const selected = [...pinned];
  // Prefer unused records when refreshing one day. Retain the old candidates
  // as a last resort when the local data is sparse.
  const ranked = makeDays(plan.center, pools, 1, plan.mode, plan.budget)[0];
  const rest = pools
    .flat()
    .sort((a, b) => separation(plan.center, a) - separation(plan.center, b));
  const choices = [...ranked, ...rest].sort(
    (a, b) => Number(conflicts(a, previous)) - Number(conflicts(b, previous)),
  );
  for (const item of choices) {
    if (selected.length >= size) break;
    if (conflicts(item, selected)) continue;
    if (!scheduleDay(options(plan, day, [...selected, item])).omitted.length)
      selected.push(item);
  }
  return selected;
}

async function orderDay(plan, day, visits, matrix, signal) {
  let seconds;
  if (matrix && visits.length) {
    try {
      seconds = await matrix([plan.center, ...visits], plan.mode, signal);
    } catch {
      signal.throwIfAborted();
    }
  }
  signal.throwIfAborted();
  const result = scheduleDay({ ...options(plan, day, visits), seconds });
  return { ...result, seconds, kind: seconds ? "matrix" : "local" };
}

export async function lookupPlan(input, findPlaces, signal, matrix) {
  const {
    center,
    interests,
    days,
    mode,
    budget,
    lodging,
    roundTrip = false,
    date = tripDate(),
    pace = "normal",
  } = input;
  const plan = {
    ...input,
    center: lodging || center,
    destination: center,
    roundTrip: !!lodging || roundTrip,
    date,
    pace,
    mode,
    budget,
    must: [],
    pools: [],
    partial: false,
    schedules: [],
    visits: [],
  };
  if (lodging && !validFavorite(lodging)) throw Error("Invalid lodging");
  if (!Number.isInteger(days) || days < 1 || days > 7)
    throw RangeError("Invalid days");
  for (const item of input.must || []) {
    const p = candidate(item, item.category);
    if (!p || conflicts(p, [plan.center, ...plan.must]))
      throw Error("Invalid must-visit");
    plan.must.push({ ...p, must: true });
  }
  for (const key of interests) {
    signal.throwIfAborted();
    try {
      const hits = await findPlaces(center, key, signal);
      plan.pools.push(
        hits.map((place) => candidate(place, key)).filter(Boolean),
      );
    } catch {
      signal.throwIfAborted();
      plan.partial = true;
    }
  }
  signal.throwIfAborted();
  if (!plan.pools.length && !plan.must.length)
    throw Error("Nearby places unavailable");
  const pinned = Array.from({ length: days }, () => []);
  // Resolve the least flexible required visits first. Never silently move one
  // to a closed day or include it twice.
  const required = plan.must.map((p) => ({
    p,
    days: pinned
      .map((_, i) => i)
      .filter((i) => scheduleDay(options(plan, i, [p])).visits.length),
  }));
  for (const { p, days: available } of required.sort(
    (a, b) => a.days.length - b.days.length,
  )) {
    for (const day of available.sort(
      (a, b) => pinned[a].length - pinned[b].length,
    )) {
      if (pinned[day].length >= (budget === "low" || pace === "slow" ? 2 : 3))
        continue;
      if (
        !scheduleDay(options(plan, day, [...pinned[day], p])).omitted.length
      ) {
        pinned[day].push(p);
        break;
      }
    }
  }
  plan.pinned = pinned;
  for (let day = 0; day < days; day++) {
    const visits = allocate(
      plan,
      day,
      plan.visits.flat(),
      pinned[day],
      days - day,
    );
    const result = await orderDay(plan, day, visits, matrix, signal);
    if (matrix && visits.length && !result.seconds) matrix = null;
    plan.schedules.push(result);
    plan.visits.push(result.visits);
  }
  if (
    !plan.must.length &&
    !plan.visits.flat().length &&
    !plan.pools.flat().length
  ) {
    if (plan.partial) throw Error("Some categories unavailable");
    return null;
  }
  return plan;
}

export async function regenerateDay(plan, day, matrix, signal) {
  const used = plan.visits.filter((_, i) => i !== day).flat();
  const visits = allocate(
    plan,
    day,
    used,
    plan.pinned[day],
    1,
    plan.visits[day],
  );
  return orderDay(plan, day, visits, matrix, signal);
}

export function editedDay(plan, day, visits, keepOrder = true) {
  const { seconds } = plan.schedules[day];
  const result = scheduleDay({
    ...options(plan, day, visits),
    seconds,
    keepOrder,
  });
  if (result.omitted.length) return null;
  return { ...result, seconds, kind: seconds ? "matrix" : "local" };
}

// Exact leg estimates from an explicit route request apply only to the same
// order, same day and same travel mode. They do not form a complete matrix.
export function withRoute(plan, day, points, mode, legs) {
  const visits = plan.visits[day];
  const expected = [
    plan.center,
    ...visits,
    ...(plan.roundTrip ? [plan.center] : []),
  ];
  if (
    mode !== plan.mode ||
    points.length !== expected.length ||
    legs.length !== expected.length - 1 ||
    points.some((p, i) => !samePlace(p, expected[i])) ||
    legs.some((leg) => !Number.isFinite(leg.duration) || leg.duration <= 0)
  )
    return;
  const seconds = (a, b) => {
    const i = expected.findIndex(
      (p, j) => samePlace(a, p) && samePlace(b, expected[j + 1]),
    );
    return legs[i]?.duration ?? Infinity;
  };
  const result = scheduleDay({
    ...options(plan, day, visits),
    seconds,
    keepOrder: true,
  });
  if (result.omitted.length) return null;
  return { ...result, seconds: plan.schedules[day].seconds, kind: "route" };
}

// Only a presentation choice can leave the device model. No free-form
// string from a model enters the page or the planning algorithm.
export async function explanationStyle(model, signal, days = 1) {
  if ((await model?.availability()) !== "available")
    throw Error("Local model unavailable");
  signal.throwIfAborted();
  const session = await model.create({ signal });
  try {
    const result = await session.prompt(
      "Choose an explanation style for a " +
        days +
        ' day itinerary. Prefer a detailed explanation for complex trips. Reply with the JSON string "brief" or "detailed".',
      {
        signal,
        responseConstraint: { type: "string", enum: ["brief", "detailed"] },
      },
    );
    signal.throwIfAborted();
    const style = JSON.parse(result);
    if (!["brief", "detailed"].includes(style)) throw Error("Invalid style");
    return style;
  } finally {
    session.destroy();
  }
}

// A proposal replaces one optional visit in place. Never reuse a matrix
// calculated for another set of stops or mutate the reviewed itinerary.
export async function weatherAlternative(
  plan,
  day,
  category,
  findPlaces,
  matrix,
  signal,
) {
  if (!["museums", "parks"].includes(category)) return null;
  const visits = plan.visits[day];
  const parks = ["parks", "outdoors"];
  const indoor = ["museums"];
  const preferred = category === "museums" ? parks : indoor;
  const eligible = visits
    .filter(
      (p) =>
        !p.must &&
        !(category === "museums" ? indoor : parks).includes(p.category),
    )
    .sort(
      (a, b) =>
        Number(preferred.includes(b.category)) -
        Number(preferred.includes(a.category)),
    );
  if (!eligible.length) return null;
  signal.throwIfAborted();
  const hits = await findPlaces(plan.destination, category, signal);
  signal.throwIfAborted();
  const used = [plan.center, ...plan.must, ...plan.visits.flat()];
  for (const hit of hits) {
    if (hit?.category !== category) continue;
    const place = candidate(hit, category);
    if (
      !place ||
      conflicts(place, used) ||
      separation(plan.destination, place) > 1100
    )
      continue;
    for (const previous of eligible) {
      const next = visits.map((p) => (p === previous ? place : p));
      const input = { ...options(plan, day, next), keepOrder: true };
      let result = scheduleDay(input);
      if (result.omitted.length) continue;
      let seconds;
      if (matrix) {
        seconds = await matrix([plan.center, ...next], plan.mode, signal);
        signal.throwIfAborted();
        result = scheduleDay({ ...input, seconds });
        if (result.omitted.length) return null;
      }
      return {
        place,
        previous,
        result: { ...result, seconds, kind: seconds ? "matrix" : "local" },
      };
    }
  }
  return null;
}
