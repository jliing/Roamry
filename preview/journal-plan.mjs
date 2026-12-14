import { addDays } from "./day-schedule.mjs";

function stop(place, event) {
  const { latitude, longitude } = place;
  return {
    anchor: event?.kind !== "visit",
    latitude,
    longitude,
    label:
      place.label ||
      place.name ||
      latitude.toFixed(4) + "°, " + longitude.toFixed(4) + "°",
    minutes: event?.travel ?? null,
    stay: event?.minutes || null,
    start: event?.at ?? null,
    source: place.provider || "",
  };
}

// Serialize the visible schedule only. Never persist a planner session, queries,
// companions, dietary preferences, budget or a reference to mutable form data.
export function snapshotPlan(plan) {
  const days = plan.schedules.map(({ events, line }, index) => {
    const stops = [stop(plan.center)];
    const breaks = [];
    for (const event of events) {
      if (event.place) stops.push(stop(event.place, event));
      else
        breaks.push({
          kind: event.kind,
          after: stops.length - 1,
          start: event.at,
          minutes: event.minutes,
        });
    }
    return {
      date: addDays(plan.date, index),
      stops,
      breaks,
      geometry: line ?? null,
    };
  });
  if (!days.some((day) => day.stops.some((s) => !s.anchor))) return null;
  return { destination: stop(plan.destination).label, mode: plan.mode, days };
}

export const credit =
  "© OpenStreetMap contributors · openstreetmap.org/copyright · OpenFreeMap · GeoNames (CC BY 4.0)";

// Public text is a separate projection. Even the destination can be a GPS fix.
export function shareText(plan, t) {
  const lines = ["Roamry · " + t[plan.mode]];
  for (const day of plan.days) {
    const visits = day.stops.filter((s) => !s.anchor);
    if (!visits.length) continue;
    lines.push("", day.date);
    visits.forEach((s, i) => lines.push(i + 1 + ". " + s.label));
  }
  return [...lines, "", credit].join("\n");
}

export function totals(entries) {
  const distinct = (field) =>
    new Set(
      entries
        .map((e) => e[field].trim().normalize("NFC").toLowerCase())
        .filter(Boolean),
    ).size;
  return {
    days: distinct("date"),
    cities: distinct("city"),
    countries: distinct("country"),
    images: entries.reduce((n, e) => n + e.photos.length, 0),
  };
}

// Small local projection. Preserve separate snapped legs and wrap around the
// first stop near the date line. Missing road geometry never creates a line.
export function mapLayout({ stops, geometry }) {
  const paths = !geometry
    ? []
    : geometry.type === "LineString"
      ? [geometry.coordinates]
      : geometry.coordinates;
  const { latitude, longitude } = stops[0];
  const cos = Math.max(0.01, Math.cos((latitude * Math.PI) / 180));
  let left = 0,
    right = 0,
    top = 0,
    bottom = 0;
  function project([lon, lat]) {
    const x = (((lon - longitude + 540) % 360) - 180) * cos;
    const y = latitude - lat;
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
    return [x, y];
  }
  const points = stops.map((s) => project([s.longitude, s.latitude]));
  const legs = paths.map((leg) => leg.map(project));
  const scale = Math.min(320 / (right - left), 126 / (bottom - top), 1e8);
  function pixel([x, y]) {
    return [
      180 + (x - (left + right) / 2) * scale,
      82 + (y - (top + bottom) / 2) * scale,
    ].map((n) => Number(n.toFixed(2)));
  }
  return {
    points: points.map(pixel),
    paths: legs.map((path) => path.map(pixel)),
  };
}
