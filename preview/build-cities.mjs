import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const source = "https://download.geonames.org/export/dump/cities15000.zip";
const previewDirectory = dirname(fileURLToPath(import.meta.url));
const outputDirectory = resolve(
  process.argv[2] ?? join(previewDirectory, "dist"),
);
const archive = resolve(
  process.argv[3] ?? join(previewDirectory, ".cache", "cities15000.zip"),
);

if (!existsSync(archive)) {
  if (process.argv[3])
    throw new Error("The specified GeoNames archive does not exist.");
  mkdirSync(dirname(archive), { recursive: true });
  const partial = `${archive}.${process.pid}.part`;
  try {
    execFileSync(
      "curl",
      [
        "--fail",
        "--location",
        "--silent",
        "--show-error",
        "--retry",
        "2",
        "--max-time",
        "90",
        "--output",
        partial,
        source,
      ],
      { stdio: "inherit" },
    );
    execFileSync("unzip", ["-tq", partial]);
    renameSync(partial, archive);
  } finally {
    rmSync(partial, { force: true });
  }
}

let data;
try {
  data = execFileSync("unzip", ["-p", archive, "cities15000.txt"], {
    encoding: "utf8",
    maxBuffer: 32 * 1024 * 1024,
  });
} catch (error) {
  throw new Error(
    `Could not extract the GeoNames city archive: ${error.code ?? error.status ?? "unzip failed"}.`,
  );
}
const cities = [];
for (const line of data.trimEnd().split("\n")) {
  const fields = line.split("\t");
  const [identifier, name, asciiName, alternateNames, lat, lon] = fields;
  const country = fields[8];
  const latitude = Number(lat);
  const longitude = Number(lon);
  const population = Number(fields[14]);
  const id = Number(identifier);
  if (
    !Number.isSafeInteger(id) ||
    id <= 0 ||
    !name ||
    !/^[A-Z]{2}$/.test(country) ||
    !lat ||
    !lon ||
    !Number.isFinite(latitude) ||
    Math.abs(latitude) > 90 ||
    !Number.isFinite(longitude) ||
    Math.abs(longitude) > 180 ||
    !Number.isSafeInteger(population) ||
    population < 0
  ) {
    throw new Error(`Invalid data in GeoNames record ${identifier}`);
  }
  const names = new Set([asciiName, ...alternateNames.split(",")]);
  names.delete("");
  names.delete(name);
  cities.push([
    id,
    name,
    country,
    latitude,
    longitude,
    population,
    [...names].join(","),
    fields[18]?.trim() || "",
  ]);
}

cities.sort((a, b) => a[0] - b[0]);
mkdirSync(outputDirectory, { recursive: true });
const output = join(outputDirectory, "cities.json");
writeFileSync(
  output,
  JSON.stringify({
    attribution: {
      author: "GeoNames",
      site: "https://www.geonames.org/",
      source,
      license: "https://creativecommons.org/licenses/by/4.0/",
      changes:
        "Converted to a compact search index with names, alternate names, coordinates, modification dates and population.",
      archiveSha256: createHash("sha256")
        .update(readFileSync(archive))
        .digest("hex"),
    },
    cities,
  }) + "\n",
);
console.log(
  `Built ${cities.length.toLocaleString("en")} GeoNames city records in ${output}`,
);
