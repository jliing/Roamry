import assert from "node:assert/strict";
import { test } from "node:test";

import { indexCities, searchCities } from "./city-search.mjs";

const records = [
  [1, "Kuala Lumpur", "MY", 3.1412, 101.68653, 1_453_975, "吉隆坡"],
  [2, "Zürich", "CH", 47.36667, 8.55, 480_998, "Zurich,苏黎世,蘇黎世"],
  [3, "Paris", "US", 33.66094, -95.55551, 24_171, "Paris Texas"],
  [4, "Paris", "FR", 48.85341, 2.3488, 2_138_551, "Parijs,巴黎"],
];

test("chooses the closest name match and ranks equally named cities by recorded population", () => {
  const cities = indexCities(records);
  assert.deepEqual(
    searchCities(cities, " Paris ").map((city) => city.country),
    ["France", "United States"],
  );
  assert.equal(searchCities(cities, "Paris US")[0].country, "United States");
  assert.equal(searchCities(cities, "PARIS FRANCE")[0].country, "France");
});

test("matches diacritics and localized aliases while preserving source coordinates", () => {
  const cities = indexCities(records);
  assert.equal(searchCities(cities, "zurich")[0].name, "Zürich");
  assert.deepEqual(searchCities(cities, "吉隆坡", "zh-CN")[0], {
    name: "Kuala Lumpur",
    category: "city",
    provider: "GeoNames",
    id: "geonames:1",
    source: "https://www.geonames.org/1/",
    updatedAt: undefined,
    country: "马来西亚",
    latitude: 3.1412,
    longitude: 101.68653,
  });
});

test("validates city rows and treats blank or unknown queries as empty", () => {
  assert.throws(() => indexCities([]), /Empty/);
  assert.throws(
    () => indexCities([[1, "Bad record", "MY", 91, 2, 10, ""]]),
    /Invalid/,
  );
  const cities = indexCities(records);
  assert.deepEqual(searchCities(cities, "?"), []);
  assert.deepEqual(searchCities(cities, "unlikely fixture mismatch"), []);
});
