import { execFileSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { overpassEndpoint } from "./discovery.mjs";
import { photonEndpoint } from "./world-search.mjs";
import { matrixConfig } from "./route-order.mjs";
import { normalizeRouteEndpoint } from "./routing.mjs";

const preview = dirname(fileURLToPath(import.meta.url));
const root = dirname(preview);
const destination = resolve(process.argv[2] ?? join(preview, "dist"));
const maplibre = resolve(
  process.argv[3] ?? join(root, "node_modules", "maplibre-gl"),
);
const leaflet = join(dirname(maplibre), "leaflet");
const revision =
  process.argv[4] ??
  execFileSync("git", ["rev-parse", "HEAD"], {
    cwd: root,
    encoding: "utf8",
  }).trim();
if (!/^[0-9a-f]{40}$/.test(revision))
  throw new Error("Expected a full Git commit SHA.");
if (existsSync(destination) && readdirSync(destination).length) {
  throw new Error(
    "Build into an empty directory so older assets cannot enter the release.",
  );
}
const { version, license } = JSON.parse(
  readFileSync(join(maplibre, "package.json"), "utf8"),
);
const lock = JSON.parse(readFileSync(join(root, "package-lock.json"), "utf8"));
if (version !== lock.packages["node_modules/maplibre-gl"]?.version) {
  throw new Error(
    "Install the locked MapLibre version before building the preview.",
  );
}
if (license !== "BSD-3-Clause")
  throw new Error(
    "The staged MapLibre assets must use the BSD-3-Clause license.",
  );
const { version: leafletVersion, license: leafletLicense } = JSON.parse(
  readFileSync(join(leaflet, "package.json"), "utf8"),
);
if (
  leafletVersion !== lock.packages["node_modules/leaflet"]?.version ||
  leafletLicense !== "BSD-2-Clause"
) {
  throw new Error("Install the locked BSD-2-Clause Leaflet package.");
}
const source = `https://github.com/jliing/Roamry/tree/${revision}`;
const photonUrl = photonEndpoint(process.env.ROAMRY_PHOTON_URL);
const discoveryUrl = overpassEndpoint(process.env.ROAMRY_OVERPASS_URL);
const routeEndpoint = normalizeRouteEndpoint(
  process.env.ROAMRY_VALHALLA_ROUTE_URL,
);

const matrixEndpoint = matrixConfig(
  routeEndpoint,
  process.env.ROAMRY_VALHALLA_MATRIX_URL,
);
const vendor = join(destination, "vendor");
const explore = join(destination, "public", "explore");
mkdirSync(vendor, { recursive: true });
mkdirSync(explore, { recursive: true });

const siteFiles = [
  "app.mjs",
  "city-search.mjs",
  "copy.mjs",
  "discovery.mjs",
  "place-categories.mjs",
  "favorites.mjs",
  "world-search.mjs",
  "nearby-tiles.mjs",
  "journal.mjs",
  "journal-copy.mjs",
  "journal-plan.mjs",
  "journal-store.mjs",
  "kuala-lumpur-route.json",
  "routing.mjs",
  "route-geometry.mjs",
  "route-order.mjs",
  "transit.mjs",
  "planner.mjs",
  "planner-copy.mjs",
  "planner-order.mjs",
  "planner-engine.mjs",
  "day-schedule.mjs",
  "poi-details.mjs",
  "raster-map.mjs",
  "weather.mjs",
  "weather-alerts.mjs",
  "trip-weather.mjs",
  "tokens.css",
  "roamry.css",
  "roamry-icon.svg",
];
for (const name of siteFiles)
  cpSync(join(preview, name), join(destination, name));
writeFileSync(
  join(destination, "discovery-config.mjs"),
  `export const discoveryUrl = ${JSON.stringify(discoveryUrl)};\nexport const photonUrl = ${JSON.stringify(photonUrl)};\n`,
);
for (const name of [
  "maplibre-gl.mjs",
  "maplibre-gl-worker.mjs",
  "maplibre-gl-shared.mjs",
  "maplibre-gl.css",
]) {
  cpSync(join(maplibre, "dist", name), join(vendor, name));
}
cpSync(join(maplibre, "LICENSE.txt"), join(vendor, "LICENSE.txt"));
cpSync(
  join(leaflet, "dist", "leaflet-src.esm.js"),
  join(vendor, "leaflet.mjs"),
);
cpSync(join(leaflet, "dist", "leaflet.css"), join(vendor, "leaflet.css"));
cpSync(join(leaflet, "dist", "images"), join(vendor, "images"), {
  recursive: true,
});
cpSync(join(leaflet, "LICENSE"), join(vendor, "LEAFLET-LICENSE.txt"));
// These are the workspace's locked open-source vector decoders.
for (const [name, file, licenseFile, expectedLicense] of [
  ["@mapbox/point-geometry", "point-geometry", "LICENSE", "ISC"],
  ["@mapbox/vector-tile", "vector-tile", "LICENSE.txt", "BSD-3-Clause"],
  ["pbf", "pbf", "LICENSE", "BSD-3-Clause"],
]) {
  const dir = join(dirname(maplibre), name);
  const info = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
  if (
    info.version !== lock.packages[`node_modules/${name}`]?.version ||
    info.license !== expectedLicense
  )
    throw new Error(`Check the locked version and license of ${name}.`);
  const code = readFileSync(join(dir, "index.js"), "utf8");
  writeFileSync(
    join(vendor, `${file}.mjs`),
    code.replace(
      "from '@mapbox/point-geometry'",
      "from './point-geometry.mjs'",
    ),
  );
  cpSync(join(dir, licenseFile), join(vendor, `${file}-LICENSE.txt`));
}
cpSync(join(root, "LICENSE"), join(destination, "LICENSE.txt"));
writeFileSync(
  join(destination, "routing-config.mjs"),
  `export const routeEndpoint = ${JSON.stringify(routeEndpoint)};\nexport const matrixEndpoint = ${JSON.stringify(matrixEndpoint)};\n`,
);

const html = readFileSync(join(preview, "index.html"), "utf8").replace(
  "__ROAMRY_SOURCE_URL__",
  source,
);
writeFileSync(
  join(destination, "index.html"),
  html.replaceAll("__ROAMRY_ROOT__", "./"),
);
writeFileSync(
  join(explore, "index.html"),
  html.replaceAll("__ROAMRY_ROOT__", "../../"),
);
writeFileSync(join(destination, ".nojekyll"), "");
writeFileSync(
  join(destination, "NOTICES.txt"),
  [
    "Roamry durable preview",
    `Corresponding source: ${source}`,
    "Roamry is based on TREK (https://github.com/liketrek/TREK), distributed under AGPL-3.0.",
    "",
    `MapLibre GL JS ${version} is licensed under BSD-3-Clause. See vendor/LICENSE.txt for its notices.`,
    "Basemap from OpenFreeMap (https://openfreemap.org/).",
    "Map data © OpenStreetMap contributors, ODbL (https://www.openstreetmap.org/copyright).",
    "Map attribution is also visible inside the map.",
    "Address and named-place results from Photon (https://github.com/komoot/photon), data © OpenStreetMap contributors, ODbL (https://www.openstreetmap.org/copyright). Wikidata identifiers are CC0 (https://www.wikidata.org/wiki/Wikidata:Licensing).",
    "Nearby places from OpenFreeMap's OpenMapTiles POI layer (OpenStreetMap contributors, ODbL) or a configured Overpass interpreter. Distances are calculated from rounded search coordinates.",
    "Tile decoding uses @mapbox/vector-tile (BSD-3-Clause), @mapbox/point-geometry (ISC) and pbf (BSD-3-Clause). See vendor/vector-tile-LICENSE.txt, vendor/point-geometry-LICENSE.txt and vendor/pbf-LICENSE.txt. The vector-tile module uses a local import path.",
    "Default routing and schedules by Transitous (https://transitous.org/sources/), subject to individual source licences. Map data © OpenStreetMap contributors (ODbL).",
    "Optional destination descriptions from Wikipedia contributors (https://creativecommons.org/licenses/by-sa/4.0/). Follow the linked article for attribution and history. Photos from Wikimedia Commons carry per-file credit and license links.",
    "Optional routes are computed by operator-configured Valhalla (https://valhalla.github.io/valhalla/) with OpenStreetMap data, ODbL.",
    "Saved route from Kuala Lumpur to Petaling Jaya calculated on 2026-12-12 by FOSSGIS Valhalla (https://valhalla1.openstreetmap.de/route) with OpenStreetMap contributors' data (ODbL). GeoNames city centers 1735161 and 1735158, CC BY 4.0. The stored response retains geometry, route metrics, travel mode and endpoints.",
    `The WebGL fallback uses Leaflet ${leafletVersion} (BSD-2-Clause, vendor/LEAFLET-LICENSE.txt) and standard OpenStreetMap tiles under the OSM Foundation tile usage policy (https://operations.osmfoundation.org/policies/tiles/).`,
    "",
    "The city search is a transformed subset of the GeoNames cities15000 archive (https://www.geonames.org/export/), CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). The dataset metadata in cities.json records the source and input checksum.",
    "",
    "Optional active US alerts from NOAA National Weather Service (https://www.weather.gov/documentation/services-web-api). Refer to local authorities for safety guidance.",
    "Weather data by Open-Meteo (https://open-meteo.com/), CC BY 4.0.",
    "This non-commercial preview uses Open-Meteo’s free endpoint. Its hosted service terms apply separately.",
    "",
  ].join("\n"),
);
execFileSync(
  process.execPath,
  [join(preview, "build-cities.mjs"), destination],
  { stdio: "inherit" },
);
console.log(`Built Roamry from ${revision} in ${destination}`);
