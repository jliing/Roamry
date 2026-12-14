import { decodeShape, readRouteJson } from "./route-geometry.mjs";

export const TRANSIT_ENDPOINT = "https://api.transitous.org/api/v6/plan";
const street = { auto: "CAR", pedestrian: "WALK", bicycle: "BIKE" };
const scheduled = new Set([
  "TRAM",
  "SUBWAY",
  "FERRY",
  "BUS",
  "COACH",
  "RAIL",
  "HIGHSPEED_RAIL",
  "LONG_DISTANCE",
  "NIGHT_RAIL",
  "REGIONAL_RAIL",
  "REGIONAL_FAST_RAIL",
  "SUBURBAN",
  "FUNICULAR",
  "AERIAL_LIFT",
  "CABLE_CAR",
  "METRO",
]);

function point(lat, lon) {
  if (
    !Number.isFinite(lat) ||
    Math.abs(lat) > 90 ||
    !Number.isFinite(lon) ||
    Math.abs(lon) > 180
  )
    throw new Error("Invalid MOTIS coordinates");
  return [lon, lat];
}

function km([x1, y1], [x2, y2]) {
  const r = Math.PI / 180;
  const a =
    Math.sin(((y1 - y2) * r) / 2) ** 2 +
    Math.cos(y1 * r) * Math.cos(y2 * r) * Math.sin(((x1 - x2) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(a)));
}

function validate(stops, mode) {
  if (
    !Array.isArray(stops) ||
    stops.length !== 2 ||
    (mode !== "transit" && !Object.hasOwn(street, mode))
  )
    throw new Error("Invalid MOTIS request");
  const points = stops.map(({ latitude, longitude }) =>
    point(latitude, longitude),
  );
  if (km(...points) < 0.001) throw new Error("Choose distinct stops");
  return points;
}

function label(value) {
  return typeof value === "string" ? value.trim().slice(0, 150) : "";
}

function serviceDescription(leg) {
  const when = new Date(leg.startTime).toISOString();
  const service =
    label(leg.displayName) || label(leg.routeShortName) || leg.mode;
  const from = label(leg.from.name);
  const to = label(leg.to.name);
  if (!from || !to || typeof leg.startTime !== "string")
    throw new Error("Incomplete boarding details");
  return [when, label(leg.agencyName), service, from + " → " + to]
    .filter(Boolean)
    .join(" · ");
}

function parseJourney(trip, points, mode) {
  if (
    !Number.isFinite(trip.duration) ||
    trip.duration <= 0 ||
    !Array.isArray(trip.legs) ||
    !trip.legs.length ||
    trip.legs.length > 40
  )
    throw new Error("Invalid MOTIS journey");
  if (trip.legs.some((leg) => leg.cancelled === true)) return null;
  const coordinates = [];
  const services = [];
  let distance = 0;
  let estimatedDistance = false;
  for (const leg of trip.legs) {
    if (mode === "transit") {
      if (scheduled.has(leg.mode)) services.push(serviceDescription(leg));
      else if (leg.mode !== "WALK") return null;
    } else if (leg.mode !== street[mode]) {
      throw new Error("Wrong mode from MOTIS");
    }
    const shape = leg.legGeometry;
    if (shape?.precision !== 6) throw new Error("Invalid MOTIS geometry");
    const path = decodeShape(shape.points);
    if (
      path.length !== shape.length ||
      coordinates.length + path.length > 24000 ||
      km(point(leg.from.lat, leg.from.lon), path[0]) > 0.3 ||
      km(point(leg.to.lat, leg.to.lon), path.at(-1)) > 0.3 ||
      (coordinates.length && km(coordinates.at(-1), path[0]) > 0.3)
    )
      throw new Error("MOTIS geometry does not match legs");
    coordinates.push(...path);
    if (Number.isFinite(leg.distance) && leg.distance >= 0)
      distance += leg.distance / 1000;
    else if (scheduled.has(leg.mode) && leg.distance == null) {
      // MOTIS reports metres only for street legs. Measure the full returned
      // transit path, never a straight line between the requested endpoints.
      estimatedDistance = true;
      for (let i = 1; i < path.length; i++)
        distance += km(path[i - 1], path[i]);
    } else throw new Error("Missing street distance");
  }
  if (mode === "transit" && !services.length) return null;
  if (
    !Number.isFinite(distance) ||
    distance <= 0 ||
    km(coordinates[0], points[0]) > 0.3 ||
    km(coordinates.at(-1), points[1]) > 0.3
  )
    throw new Error("MOTIS geometry does not match requested stops");
  // Journey duration includes waiting between services.
  const duration = trip.duration;
  return {
    line: { type: "LineString", coordinates },
    distance,
    estimatedDistance,
    duration,
    mode,
    legs: [{ distance, duration }],
    provider: "Transitous",
    details: services.join("\n"),
  };
}

export function parseTransit(data, stops, mode = "transit") {
  const points = validate(stops, mode);
  const journeys = mode === "transit" ? data?.itineraries : data?.direct;
  if (
    !Array.isArray(journeys) ||
    journeys.length > 120 ||
    km(points[0], point(data.from.lat, data.from.lon)) > 0.005 ||
    km(points[1], point(data.to.lat, data.to.lon)) > 0.005
  )
    throw new Error("Invalid MOTIS reply");
  let malformed = false;
  const choices = [];
  for (const trip of journeys) {
    try {
      const route = parseJourney(trip, points, mode);
      if (!route) continue;
      if (
        !choices.some(
          (previous) =>
            previous.details === route.details &&
            JSON.stringify(previous.line) === JSON.stringify(route.line),
        )
      )
        choices.push(route);
      if (choices.length === 3) break;
    } catch {
      malformed = true;
    }
  }
  if (choices.length) {
    const [primary, ...alternatives] = choices;
    return alternatives.length ? { ...primary, alternatives } : primary;
  }
  if (malformed) throw new Error("No valid MOTIS itinerary");
  return null;
}

let nextRequest = 0;

// Caller must request one leg per user action. No retries, background
// refresh, route matrices or automated planning against the public service.
export async function requestTransit(
  endpoint,
  stops,
  signal,
  mode = "transit",
) {
  validate(stops, mode);
  signal?.throwIfAborted();
  const url = new URL(endpoint, import.meta.url);
  if (
    (url.protocol !== "https:" &&
      url.origin !== new URL(import.meta.url).origin) ||
    !endpoint ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  )
    throw new Error("Invalid MOTIS endpoint");
  const transit = mode === "transit";
  const params = url.searchParams;
  stops.forEach(({ latitude, longitude }, index) =>
    params.set(
      index ? "toPlace" : "fromPlace",
      latitude.toFixed(6) + "," + longitude.toFixed(6),
    ),
  );
  params.set("directModes", transit ? "" : street[mode]);
  if (transit) params.set("numItineraries", "2");
  else {
    params.set("transitModes", "");
    params.set("maxDirectTime", "7200");
  }
  if (Date.now() < nextRequest)
    throw new Error("Please wait before routing again");
  nextRequest = Date.now() + 1500;
  // Transitous requires an identifying browser Referer. Use only the
  // application root so path parameters, queries and fragments stay private.
  const response = await fetch(url, {
    credentials: "omit",
    redirect: "error",
    cache: "no-store",
    referrer:
      globalThis.document?.querySelector("a.brand")?.href ??
      new URL("./", import.meta.url).href,
    referrerPolicy: "no-referrer-when-downgrade",
    signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
  });
  if (!response.ok || !response.body) {
    void response.body?.cancel().catch(() => {});
    throw new Error("MOTIS unavailable");
  }
  return parseTransit(await readRouteJson(response), stops, mode);
}
