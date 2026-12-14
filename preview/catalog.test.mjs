import { placeResultLabel } from "./city-search.mjs";
import assert from "node:assert/strict";
import { test } from "node:test";
import { categoryLabel, classify, filters } from "./place-categories.mjs";
import { extractDetails } from "./poi-details.mjs";
import { parseOverpassPlaces } from "./discovery.mjs";
import { parsePhoton, photonEndpoint, searchWorld } from "./world-search.mjs";
import { validFavorite } from "./favorites.mjs";

test("all discovery filters have localized names and supporting OSM and tile evidence", () => {
  const examples = {
    attractions: ["tourism", "attraction"],
    restaurants: ["amenity", "restaurant"],
    cafes: ["amenity", "cafe"],
    streetFood: ["amenity", "food_truck"],
    nightMarkets: ["amenity", "marketplace", "Pasar Malam"],
    bars: ["amenity", "pub"],
    lodging: ["tourism", "hostel"],
    hotels: ["tourism", "hotel"],
    shopping: ["shop", "supermarket"],
    museums: ["tourism", "museum"],
    heritage: ["historic", "castle"],
    parks: ["leisure", "park"],
    outdoors: ["natural", "beach"],
    entertainment: ["amenity", "cinema"],
    transport: ["highway", "bus_stop"],
  };
  assert.deepEqual(filters, [
    ...Object.keys(examples).sort(
      (a, b) => filters.indexOf(a) - filters.indexOf(b),
    ),
    "all",
  ]);
  for (const [category, [key, value, name = "Example"]] of Object.entries(
    examples,
  )) {
    for (const lang of ["en", "zh", "ms"])
      assert(categoryLabel(category, lang));
    assert.equal(classify({ [key]: value, name }, category), category);
    assert.equal(classify({ subclass: value, name }, category, true), category);
  }
  assert.equal(classify({ amenity: "fast_food" }, "streetFood"), undefined);
  assert.equal(
    classify({ class: "fast_food", name: "Street Food" }, "streetFood", true),
    "streetFood",
  );
  assert.equal(
    classify(
      { amenity: "marketplace", opening_hours: "18:00-23:00" },
      "nightMarkets",
    ),
    undefined,
  );
  assert.equal(classify({ tourism: "hotel" }, "lodging"), "hotels");
  assert.equal(classify({ tourism: "museum" }, "attractions"), "museums");
});
test("address, price and website must be supported by source fields", () => {
  const facts = extractDetails({
    "addr:housenumber": "5",
    "addr:street": "Lane",
    "addr:city": "City",
    charge: "MYR 20",
    website: "https://example.org/info",
  });
  assert.equal(facts.address, "5 Lane, City");
  assert.equal(facts.price, "MYR 20");
  assert.equal(facts.website, "https://example.org/info");
  for (const value of ["yes", "no", "free", false, "1", "unknown", "$-22"]) {
    const unknown = extractDetails({
      fee: value,
      charge: value,
      "addr:city": "City",
    });
    assert.equal(unknown.price, "");
    assert.equal(unknown.address, "");
  }
  for (const value of [
    "javascript:alert(1)",
    "http://127.0.0.1/a",
    "https://user@example.org",
    "data:text/html,test",
    "//example.org",
  ])
    assert.equal(extractDetails({ website: value }).website, "");
});
test("preserves explicit record dates separately from query and database times", () => {
  const center = { latitude: 3, longitude: 101 };
  const row = {
    type: "node",
    id: 1,
    tags: { name: "Test", tourism: "museum" },
    lat: 3,
    lon: 101,
  };
  const [a, b] = parseOverpassPlaces(
    {
      osm3s: { timestamp_osm_base: "2026-01-01T00:00:00Z" },
      elements: [row, { ...row, id: 2, timestamp: "2025-01-01T00:00:00Z" }],
    },
    "all",
    center,
  );
  assert.equal(a.updatedAt, undefined);
  assert.equal(b.updatedAt, "2025-01-01T00:00:00Z");
  assert.equal(b.provider, "Overpass");
  assert.equal(b.category, "museums");
  assert.equal(validFavorite(b), true);
  assert.equal(validFavorite({ ...b, source: "https://example.org/" }), false);
});
const feature = {
  type: "Feature",
  geometry: { type: "Point", coordinates: [101, 3] },
  properties: {
    osm_type: "N",
    osm_id: 5,
    osm_key: "amenity",
    osm_value: "cafe",
    name: "Example café",
    street: "Example St",
    housenumber: "10",
    city: "Example",
    country: "MY",
  },
};
const collection = (...features) => ({ type: "FeatureCollection", features });
test("Photon checks IDs and coordinates, deduplicates by object identity and supports unnamed addresses", () => {
  const [hit, address] = parsePhoton(
    collection(feature, feature, {
      ...feature,
      properties: {
        ...feature.properties,
        osm_id: 8,
        osm_key: "building",
        osm_value: "yes",
        type: "house",
        name: null,
      },
    }),
  );
  assert.equal(hit.source, "https://www.openstreetmap.org/node/5");
  assert.equal(hit.category, "cafes");
  assert.equal(hit.updatedAt, undefined);
  assert.equal(address.category, "address");
  assert.equal(address.label, "10 Example St, Example, MY");
  assert(validFavorite(hit));
  assert.deepEqual(parsePhoton(collection()), []);
  for (const invalid of [
    { ...feature, geometry: { type: "Point", coordinates: [0, 91] } },
    { ...feature, properties: { ...feature.properties, osm_id: -1 } },
    {},
  ])
    assert.throws(() => parsePhoton(collection(invalid)));
  for (const url of [
    "//host/api/",
    "http://host/",
    "https://user:pwd@host/",
    "https://host/?key=a",
  ])
    assert.throws(() => photonEndpoint(url));
});
test("global search sends only explicit query and limit, caches hits, throttles and can be disabled", async (t) => {
  const spy = t.mock.method(globalThis, "fetch", async () =>
    Response.json(collection(feature)),
  );
  const search = (q, ep = photonEndpoint()) =>
    searchWorld(ep, q, new AbortController().signal);
  await assert.rejects(search("a"));
  await assert.rejects(search("Example", null));
  assert.equal(spy.mock.callCount(), 0);
  await search("Example");
  await search("Example");
  await assert.rejects(search("Other"), RangeError);
  assert.equal(spy.mock.callCount(), 1);
  const [url, opts] = spy.mock.calls[0].arguments;
  assert.deepEqual(Object.fromEntries(url.searchParams), {
    q: "Example",
    limit: "8",
  });
  assert.equal(opts.credentials, "omit");
  assert.equal(opts.redirect, "error");
});

test("like-named features keep type and coordinates without a guessed category", () => {
  const square = {
    ...feature,
    properties: {
      ...feature.properties,
      osm_id: 10,
      osm_key: "place",
      osm_value: "square",
    },
    geometry: { type: "Point", coordinates: [101, 3.01] },
  };
  const hits = parsePhoton(collection(feature, square));
  assert.equal(hits.length, 2);
  assert.equal(hits[1].category, "");
  assert.match(
    placeResultLabel(hits[1], hits, "en"),
    /place=square · 3.01000, 101.00000/,
  );
  assert.match(placeResultLabel(hits[0], hits, "zh-CN"), /咖啡馆 · 3.00000/);
});
