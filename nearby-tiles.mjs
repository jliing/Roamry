// OpenFreeMap's worldwide OpenMapTiles POI layer has full detail at z14.
const ZOOM = 14;
const WIDTH = 2 ** ZOOM;
const METRES_PER_DEGREE = 111_195;
const SOURCE = "https://tiles.openfreemap.org/planet";
const TILE_LIMIT = 2 * 1024 * 1024;

const types = {
  attractions: new Set([
    "attraction",
    "museum",
    "zoo",
    "castle",
    "gallery",
    "art_gallery",
    "monument",
    "theme_park",
    "viewpoint",
  ]),
  restaurants: new Set(["restaurant", "fast_food", "food_court"]),
  cafes: new Set(["cafe"]),
  shopping: new Set([
    "shop",
    "mall",
    "clothing_store",
    "grocery",
    "supermarket",
    "marketplace",
    "department_store",
  ]),
  outdoors: new Set([
    "park",
    "garden",
    "nature_reserve",
    "beach",
    "peak",
    "viewpoint",
  ]),
};

function tileY(latitude) {
  const lat = Math.max(-85.05112878, Math.min(85.05112878, latitude));
  return Math.floor(
    (WIDTH * (1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI)) / 2,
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

async function readBytes(url, signal, limit) {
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
  return new Blob(pieces).arrayBuffer();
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

export function matchesCategory(properties, category) {
  const allowed = types[category];
  if (
    category === "shopping" &&
    ["ticket", "vacant", "no"].includes(properties.subclass)
  )
    return false;
  return allowed.has(properties.class) || allowed.has(properties.subclass);
}

export async function tilePlaces(category, center, radius, signal) {
  const [{ VectorTile }, { PbfReader }, template] = await Promise.all([
    import("./vendor/vector-tile.mjs"),
    import("./vendor/pbf.mjs"),
    tileTemplate(signal),
  ]);
  const places = new Map();
  for (const [x, y] of nearbyTiles(center, radius)) {
    const url = template
      .replace("{z}", ZOOM)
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
        !matchesCategory(feature.properties, category)
      )
        continue;
      const geometry = feature.toGeoJSON(x, y, ZOOM).geometry;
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
        latitude,
        longitude,
        source: `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=18/${latitude}/${longitude}`,
      });
    }
  }
  return [...places.values()];
}
