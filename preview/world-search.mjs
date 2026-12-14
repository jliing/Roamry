import { extractDetails } from "./poi-details.mjs";
import { categories, classify } from "./place-categories.mjs";
import { validPoint } from "./route-geometry.mjs";

const objectTypes = { N: "node", W: "way", R: "relation" };
const text = (value, max = 200) =>
  typeof value === "string" && value.length <= max && !/[\p{Cc}]/u.test(value)
    ? value.trim()
    : "";
export function photonEndpoint(value = "https://photon.komoot.io/api/") {
  if (value === "off") return null;
  if (/^\/(?:[\w-]+\/)*[\w-]+\/?$/.test(value)) return value;
  const url = URL.parse(value);
  if (
    url?.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  )
    throw Error("Use a credential-free Photon endpoint or off");
  return url.href;
}
export function parsePhoton(data) {
  if (
    data?.type !== "FeatureCollection" ||
    !Array.isArray(data.features) ||
    data.features.length > 8
  )
    throw Error("Invalid Photon reply");
  const hits = new Map();
  for (const feature of data.features) {
    const p = feature?.properties;
    if (
      !p ||
      feature.type !== "Feature" ||
      feature.geometry?.type !== "Point" ||
      !Array.isArray(feature.geometry.coordinates)
    )
      continue;
    const [longitude, latitude] = feature.geometry.coordinates;
    if (
      !validPoint(latitude, longitude) ||
      !Number.isSafeInteger(p.osm_id) ||
      p.osm_id <= 0 ||
      !Object.hasOwn(objectTypes, p.osm_type)
    )
      continue;
    const kind = objectTypes[p.osm_type],
      id = "osm:" + kind + ":" + p.osm_id;
    const tags = { name: text(p.name) };
    if (categories.all.some(([key]) => key === p.osm_key))
      tags[p.osm_key] = text(p.osm_value);
    // Self-hosted Photon can include a whitelisted set of extra OSM tags.
    for (const key of [
      "opening_hours",
      "website",
      "contact:website",
      "charge",
      "price",
      "description",
      "wikidata",
    ]) {
      tags[key] = text(p.extra?.[key], 2048);
    }
    for (const field of [
      "housenumber",
      "street",
      "city",
      "postcode",
      "state",
      "country",
      "suburb",
    ]) {
      tags["addr:" + field] = text(p[field], 150);
    }
    const details = extractDetails(tags);
    const label = tags.name || details.address;
    if (!label || hits.has(id)) continue;
    const category =
      classify(tags) ||
      (p.type === "house" ? "address" : p.type === "city" ? "city" : "");
    hits.set(id, {
      id,
      label,
      category,
      latitude,
      longitude,
      provider: "Photon",
      sourceType:
        /^[a-z_]{1,40}$/.test(p.osm_key) &&
        /^[a-z_0-9-]{1,55}$/.test(p.osm_value) &&
        typeof p.osm_key === "string" &&
        typeof p.osm_value === "string"
          ? p.osm_key + "=" + p.osm_value
          : "",
      source: "https://www.openstreetmap.org/" + kind + "/" + p.osm_id,
      details,
      context: [
        ...new Set(
          [text(p.city), text(p.state), text(p.country)].filter(
            (v) => v && !label.includes(v),
          ),
        ),
      ].join(", "),
    });
  }
  if (data.features.length && !hits.size)
    throw Error("Missing usable Photon records");
  return [...hits.values()];
}
const cache = new Map();
let next = 0;
export async function searchWorld(endpoint, query, signal) {
  if (
    !endpoint ||
    typeof query !== "string" ||
    query.trim().length < 2 ||
    query.length > 100 ||
    !text(query)
  )
    throw Error("Invalid search");
  signal.throwIfAborted();
  const url = new URL(photonEndpoint(endpoint), import.meta.url);
  url.searchParams.set("q", query.trim());
  url.searchParams.set("limit", "8");
  const now = Date.now();
  const entry = cache.get(url.href);
  if (entry?.until > now) return entry.places;
  if (next > now) throw new RangeError("Slow down");
  next = now + 10000;
  const response = await fetch(url, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(9000)]),
    credentials: "omit",
    redirect: "error",
    referrerPolicy: "origin",
    cache: "no-store",
  });
  if (!response.ok || !response.body) {
    await response.body?.cancel();
    if ([429, 503].includes(response.status)) {
      const header = response.headers.get("Retry-After");
      next = Math.max(
        Date.now() + 60000,
        Date.parse(header) || 0,
        Date.now() + (Number(header) || 0) * 1000,
      );
      throw new RangeError("Slow down");
    }
    throw Error("Search unavailable");
  }
  const reader = response.body.getReader(),
    decoder = new TextDecoder();
  let bytes = 0,
    body = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    bytes += value.byteLength;
    if (bytes > 128000) {
      await reader.cancel();
      throw Error("Response too large");
    }
    body += decoder.decode(value, { stream: true });
  }
  signal.throwIfAborted();
  const places = parsePhoton(JSON.parse(body + decoder.decode()));
  cache.set(url.href, { until: now + 300000, places });
  if (cache.size > 12) cache.delete(cache.keys().next().value);
  return places;
}
