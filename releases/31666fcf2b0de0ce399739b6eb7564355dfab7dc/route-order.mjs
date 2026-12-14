import { readRouteJson, validPoint } from "./route-geometry.mjs";

export const MAX_STOPS = 7;

export function samePlace(a, b) {
  return (
    !!a &&
    !!b &&
    a.latitude === b.latitude &&
    (a.longitude === b.longitude || Math.abs(a.longitude - b.longitude) === 360)
  );
}

export function validStops(stops) {
  return (
    Array.isArray(stops) &&
    stops.length >= 2 &&
    stops.length <= MAX_STOPS &&
    stops.every(
      (point, i) =>
        validPoint(point?.latitude, point?.longitude) &&
        !samePlace(point, stops[i - 1]),
    )
  );
}

// Wrap the selected visits without silently dropping the destination or a stop
// over the limit. For a previous round trip only the two anchors change.
export function hotelTrip(hotel, stops) {
  if (!hotel) return null;
  const visits = stops.filter(Boolean);
  if (visits.length > 1 && samePlace(visits[0], visits.at(-1))) {
    visits.pop();
    visits.shift();
  }
  if (samePlace(visits[0], hotel)) visits.shift();
  if (samePlace(visits.at(-1), hotel)) visits.pop();
  const points = [hotel, ...visits, hotel];
  return validStops(points) ? points : null;
}

// Exact search over at most five movable visits. Fixed endpoints, directed
// costs and strict comparison give a stable result even on an asymmetric graph.
export function orderVisits(start, visits, end, cost) {
  if (visits.length > MAX_STOPS - 2) throw new RangeError("Too many visits");
  let best;
  let minimum = Infinity;
  function visit(previous, path, remaining, sum) {
    if (sum >= minimum) return;
    if (!remaining.length) {
      const total = sum + (end ? cost(previous, end) : 0);
      if (total < minimum) {
        best = path;
        minimum = total;
      }
      return;
    }
    remaining.forEach((point, i) => {
      if (samePlace(previous, point)) return;
      visit(
        point,
        [...path, point],
        remaining.filter((_, j) => j !== i),
        sum + cost(previous, point),
      );
    });
  }
  visit(start, [], visits, 0);
  if (!best) throw new Error("No valid order");
  return { visits: best, cost: minimum };
}

export function reorderStops(stops, cost) {
  if (!validStops(stops)) throw new Error("Invalid stops");
  const end = stops.at(-1);
  const result = orderVisits(stops[0], stops.slice(1, -1), end, (a, b) =>
    samePlace(a, b) ? Infinity : cost(a, b),
  );
  return { stops: [stops[0], ...result.visits, end], cost: result.cost };
}

// The matrix endpoint is a separate, explicit operator opt-in. Public
// deployments without a road graph cannot discover one from a route URL.
export function matrixConfig(routeEndpoint, raw) {
  if (!raw?.trim()) return null;
  const path = raw.trim();
  if (
    !routeEndpoint ||
    !/^\/(?:[\w-]+\/)*sources_to_targets$/.test(path) ||
    !/^\/(?:[\w-]+\/)*route$/.test(routeEndpoint) ||
    path !== routeEndpoint.replace(/route$/, "sources_to_targets")
  )
    throw new Error(
      "Use sibling same-origin /route and /sources_to_targets operator paths",
    );
  return path;
}

export function readTimes(data, count) {
  const rows = data?.sources_to_targets;
  if (!Array.isArray(rows) || rows.length !== count)
    throw new Error("Missing matrix");
  return rows.map((row, i) => {
    if (!Array.isArray(row) || row.length !== count)
      throw new Error("Incomplete row");
    return row.map((cell, j) => {
      if (
        cell?.from_index !== i ||
        cell.to_index !== j ||
        !Number.isFinite(cell.time) ||
        (i === j ? cell.time !== 0 : cell.time <= 0)
      )
        throw new Error("Invalid or unreachable travel time");
      return cell.time;
    });
  });
}

export async function travelTimes(
  routeEndpoint,
  matrixEndpoint,
  stops,
  mode,
  signal,
) {
  const path = matrixConfig(routeEndpoint, matrixEndpoint);
  if (
    !path ||
    !validStops(stops) ||
    !["auto", "pedestrian", "bicycle"].includes(mode)
  )
    throw new Error("Time matrix unavailable");
  signal.throwIfAborted();
  const unique = stops.filter(
    (p, i) => stops.findIndex((q) => samePlace(p, q)) === i,
  );
  const index = (point) => unique.findIndex((p) => samePlace(p, point));
  const points = unique.map(({ latitude: lat, longitude: lon }) => ({
    lat,
    lon,
  }));
  const response = await fetch(path, {
    method: "POST",
    credentials: "omit",
    cache: "no-store",
    redirect: "error",
    mode: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      sources: points,
      targets: points,
      costing: mode,
      units: "kilometers",
      verbose: true,
    }),
    signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]),
  });
  if (!response.ok || !response.body) {
    void response.body?.cancel().catch(() => {});
    throw new Error("Time matrix unavailable");
  }
  const times = readTimes(await readRouteJson(response), unique.length);
  signal.throwIfAborted();
  return (a, b) => times[index(a)]?.[index(b)];
}

export async function orderByTime(
  routeEndpoint,
  matrixEndpoint,
  stops,
  mode,
  signal,
) {
  const seconds = await travelTimes(
    routeEndpoint,
    matrixEndpoint,
    stops,
    mode,
    signal,
  );
  return reorderStops(stops, seconds);
}
