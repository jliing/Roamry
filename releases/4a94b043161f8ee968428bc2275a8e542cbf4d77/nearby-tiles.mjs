// OpenFreeMap's worldwide OpenMapTiles POI layer has full detail at z14.
import { classify, matchesKeyword } from "./place-categories.mjs";
import { extractDetails } from "./poi-details.mjs";

const ZOOM = 14;
const WIDTH = 2 ** ZOOM;
const METRES_PER_DEGREE = 111_195;
const SOURCE = "https://tiles.openfreemap.org/planet";
const TILE_LIMIT = 2 * 1024 * 1024;

export {
  matchesCategory,
  matchesKeyword,
  nightMarket,
} from "./place-categories.mjs";

function tileY(latitude, width = WIDTH) {
  const lat = Math.max(-85.05112878, Math.min(85.05112878, latitude));
  return Math.floor(
    (width * (1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI)) / 2,
  );
}

export function nearbyTiles({ latitude, longitude }, radius) {
  if (
    !Number.isFinite(latitude) ||
    Math.abs(latitude) > 85.05112878 ||
    !Number.isFinite(longitude) ||
    Math.abs(longitude) > 180
  )
    throw new Error("Selection outside the tiled map");
  const dy = radius / METRES_PER_DEGREE;
  const dx = dy / Math.cos((latitude * Math.PI) / 180);
  const tileX = (lon) => Math.floor((WIDTH * (lon + 180)) / 360);
  const x = tileX(longitude);
  const y = tileY(latitude);
  const points = [];
  // Keep the query bounded even close to the Mercator latitude limit.
  for (
    let i = Math.max(x - 1, tileX(longitude - dx));
    i <= Math.min(x + 1, tileX(longitude + dx));
    i++
  ) {
    for (
      let j = Math.max(0, y - 1, tileY(latitude + dy));
      j <= Math.min(WIDTH - 1, y + 1, tileY(latitude - dy));
      j++
    ) {
      points.push([(i + WIDTH) % WIDTH, j]);
    }
  }
  return points;
}

const tileX = (longitude, width) =>
  Math.floor((width * (longitude + 180)) / 360);
const wrap = (longitude) => ((longitude + 540) % 360) - 180;

// Bounds may be wrapped across the date line or unwrapped by the map engine.
// Keep the complete box. At lower zooms only the source's visible subset exists.
export function areaForBounds({ west, east, south, north } = {}) {
  const span = east - west;
  if (
    ![west, east, north, south].every(Number.isFinite) ||
    north <= south ||
    Math.abs(north) > 85.05112878 ||
    Math.abs(south) > 85.05112878 ||
    Math.abs(span) >= 360 ||
    !span
  )
    return null;
  west = wrap(west % 360);
  east = west + (span > 0 ? span : span + 360);
  for (let zoom = ZOOM; zoom >= 11; zoom--) {
    const width = 2 ** zoom;
    const x1 = tileX(west, width),
      x2 = tileX(east, width);
    const y1 = Math.max(0, tileY(north, width)),
      y2 = Math.min(width - 1, tileY(south, width));
    if ((x2 - x1 + 1) * (y2 - y1 + 1) > 9) continue;
    const tiles = [];
    for (let x = x1; x <= x2; x++) {
      for (let y = y1; y <= y2; y++) tiles.push([x % width, y]);
    }
    return {
      west,
      east: wrap(east),
      south,
      north,
      zoom,
      tiles,
      center: {
        latitude: (south + north) / 2,
        longitude: wrap((west + east) / 2),
      },
    };
  }
  return null;
}

export function inArea({ west, east, south, north }, latitude, longitude) {
  return (
    latitude >= south &&
    latitude <= north &&
    (west > east
      ? longitude >= west || longitude <= east
      : longitude >= west && longitude <= east)
  );
}

const cache = new Map();
const CACHE_LIMIT = 6 * 1024 * 1024;
async function readBytes(url, signal, limit) {
  signal?.throwIfAborted();
  const cached = cache.get(url);
  if (cached && cached.until > Date.now()) return cached.bytes;
  const response = await fetch(url, {
    credentials: "omit",
    redirect: "error",
    signal,
  });
  if (!response.ok || !response.body) throw new Error("Map data unavailable");
  const stream = response.body.getReader();
  let size = 0;
  const pieces = [];
  for (;;) {
    const { done, value } = await stream.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await stream.cancel();
      throw new Error("Unexpected map response size");
    }
    pieces.push(value);
  }
  const bytes = await new Blob(pieces).arrayBuffer();
  cache.set(url, { bytes, until: Date.now() + 60_000 });
  let total = [...cache.values()].reduce(
    (sum, item) => sum + item.bytes.byteLength,
    0,
  );
  for (const [key, item] of cache) {
    if (cache.size <= 16 && total <= CACHE_LIMIT) break;
    cache.delete(key);
    total -= item.bytes.byteLength;
  }
  return bytes;
}

async function tileTemplate(signal) {
  const buffer = await readBytes(SOURCE, signal, 128_000);
  const url = JSON.parse(new TextDecoder().decode(buffer)).tiles?.[0];
  if (
    typeof url !== "string" ||
    !/^https:\/\/tiles\.openfreemap\.org\/planet\/[\w-]+\/\{z\}\/\{x\}\/\{y\}\.pbf$/.test(
      url,
    )
  )
    throw new Error("Unexpected OpenFreeMap template");
  return url;
}

export async function tilePlaces(
  category,
  center,
  radius,
  signal,
  { area, keyword } = {},
) {
  const zoom = area?.zoom ?? ZOOM;
  const [{ VectorTile }, { PbfReader }, template] = await Promise.all([
    import("./vendor/vector-tile.mjs"),
    import("./vendor/pbf.mjs"),
    tileTemplate(signal),
  ]);
  const places = new Map();
  for (const [x, y] of area?.tiles ?? nearbyTiles(center, radius)) {
    const url = template
      .replace("{z}", zoom)
      .replace("{x}", x)
      .replace("{y}", y);
    const bytes = await readBytes(url, signal, TILE_LIMIT);
    const layer = new VectorTile(new PbfReader(bytes)).layers.poi;
    if (!layer) continue;
    for (let i = 0; i < layer.length; i++) {
      const feature = layer.feature(i);
      const name = feature.properties.name;
      if (
        feature.type !== 1 ||
        typeof name !== "string" ||
        !name.trim() ||
        name.length > 200 ||
        !matchesKeyword(feature.properties, keyword)
      )
        continue;
      const actual = classify(feature.properties, category, true);
      if (!actual) continue;
      const geometry = feature.toGeoJSON(x, y, zoom).geometry;
      if (geometry.type !== "Point") continue;
      const [longitude, latitude] = geometry.coordinates;
      if (
        !Number.isFinite(latitude) ||
        Math.abs(latitude) > 90 ||
        !Number.isFinite(longitude) ||
        Math.abs(longitude) > 180
      )
        continue;
      const id = `ofm:${name.trim()}:${latitude.toFixed(5)}:${longitude.toFixed(5)}`;
      places.set(id, {
        id,
        label: name.trim(),
        provider: "OpenFreeMap",
        category: actual,
        details: extractDetails(feature.properties),
        latitude,
        longitude,
        source: `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=18/${latitude}/${longitude}`,
      });
    }
  }
  return [...places.values()];
}
