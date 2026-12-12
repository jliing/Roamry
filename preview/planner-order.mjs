// Geometry is used only to rank destinations. Travel distances and durations
// must come from the routing provider, including after an edit.
function validPoint(point) {
  return (
    Number.isFinite(point?.latitude) &&
    Math.abs(point.latitude) <= 90 &&
    Number.isFinite(point.longitude) &&
    Math.abs(point.longitude) <= 180
  );
}

function separation(a, b) {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((a.latitude - b.latitude) * rad) / 2) ** 2 +
    Math.cos(a.latitude * rad) *
      Math.cos(b.latitude * rad) *
      Math.sin(((a.longitude - b.longitude) * rad) / 2) ** 2;
  return 12_742_000 * Math.asin(Math.min(1, Math.sqrt(h)));
}

// At most six permutations. Start at the selected location, with no forced return.
export function optimize(center, places) {
  if (!validPoint(center) || places.length > 3 || !places.every(validPoint)) {
    throw new RangeError("Invalid day stops");
  }
  let best;
  let shortest = Infinity;
  function visit(path, remaining, length) {
    if (length >= shortest) return;
    if (!remaining.length) {
      best = path;
      shortest = length;
      return;
    }
    remaining.forEach((point, index) =>
      visit(
        [...path, point],
        remaining.filter((_, i) => i !== index),
        length + separation(path.at(-1) ?? center, point),
      ),
    );
  }
  visit([], places, 0);
  return best;
}

function uniqueStops(center, pools, exclude) {
  const ids = new Set([center.id, ...exclude]);
  const location = (p) =>
    [p.latitude, p.longitude === 180 ? -180 : p.longitude].join(",");
  const points = new Set([location(center)]);
  const candidates = [];
  for (const [interest, pool] of pools.entries()) {
    for (const place of pool) {
      if (
        !validPoint(place) ||
        typeof place.id !== "string" ||
        !place.id.trim() ||
        typeof place.label !== "string" ||
        !place.label.trim() ||
        ids.has(place.id) ||
        points.has(location(place))
      )
        continue;
      if (
        place.source &&
        !/^https:\/\/www\.openstreetmap\.org\//.test(place.source)
      )
        continue;
      candidates.push({ place, interest });
      ids.add(place.id);
      points.add(location(place));
    }
  }
  return candidates;
}

export function makeDays(center, pools, days, mode, budget, exclude = []) {
  if (!validPoint(center) || !Number.isInteger(days) || days < 1 || days > 7) {
    throw new RangeError("Invalid planning area or day count");
  }
  const remaining = uniqueStops(center, pools, exclude);
  const counts = pools.map(() => 0);
  // Bias toward shorter outings for walking and fewer visits on a low
  // budget. These are preference weights, not fares, fees or road costs.
  const cap = budget === "low" ? 2 : 3;
  const diversity = budget === "low" ? 50 : budget === "flexible" ? 1000 : 300;
  const weight =
    diversity * (mode === "pedestrian" ? 0.5 : mode === "bicycle" ? 0.75 : 1);
  return Array.from({ length: days }, (_, day) => {
    const stops = [];
    const seen = new Set();
    const size = Math.min(cap, Math.ceil(remaining.length / (days - day)));
    while (stops.length < size) {
      const previous = stops.at(-1) ?? center;
      const score = ({ place, interest }) =>
        separation(previous, place) +
        weight * (counts[interest] + Number(seen.has(interest)));
      const next = remaining.reduce((best, candidate) =>
        score(candidate) < score(best) ? candidate : best,
      );
      remaining.splice(remaining.indexOf(next), 1);
      stops.push(next.place);
      seen.add(next.interest);
      counts[next.interest]++;
    }
    return optimize(center, stops);
  });
}
