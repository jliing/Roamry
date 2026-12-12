import assert from "node:assert/strict";
import test from "node:test";
import { matchesCategory, nearbyTiles } from "./nearby-tiles.mjs";
import {
  discoverPlaces,
  makeOverpassQuery,
  overpassEndpoint,
  parseOverpassPlaces,
} from "./discovery.mjs";

const center = { latitude: 3.159, longitude: 101.712 };

test("OpenFreeMap searches stay bounded across tile edges and the antimeridian", () => {
  assert.deepEqual(nearbyTiles({ latitude: 0, longitude: 0 }, 1000), [
    [8191, 8191],
    [8191, 8192],
    [8192, 8191],
    [8192, 8192],
  ]);
  for (const latitude of [3.14, -68, 84.9]) {
    const cells = nearbyTiles({ latitude, longitude: 179.9999 }, 1000);
    assert(cells.some(([x]) => x === 0));
    assert(cells.some(([x]) => x === 16383));
    assert(cells.length <= 9);
  }
  assert.throws(() => nearbyTiles({ latitude: 90, longitude: 120 }, 1000));
});

test("OpenMapTiles category matching uses POI tags and excludes unrelated shops", () => {
  assert(matchesCategory({ class: "cafe" }, "cafes"));
  assert(matchesCategory({ subclass: "mall" }, "shopping"));
  assert(!matchesCategory({ class: "shop", subclass: "ticket" }, "shopping"));
  assert(matchesCategory({ class: "attraction" }, "attractions"));
  assert(matchesCategory({ subclass: "park" }, "outdoors"));
  assert(matchesCategory({ class: "restaurant" }, "restaurants"));
  assert(!matchesCategory({ class: "shop", subclass: "books" }, "cafes"));
});
const node = {
  type: "node",
  id: 1,
  lat: 3.16,
  lon: 101.712,
  tags: { name: "Example café", amenity: "cafe" },
};

test("requires an explicit HTTPS or same-origin endpoint without query or credentials", () => {
  assert.equal(overpassEndpoint(undefined), null);
  assert.equal(overpassEndpoint("/api/overpass"), "/api/overpass");
  assert.equal(
    overpassEndpoint("https://maps.example.test/overpass"),
    "https://maps.example.test/overpass",
  );
  for (const endpoint of [
    "//maps.example.test/api",
    "/\\maps.example.test/api",
    "http://maps.example.test/api",
    "https://user:secret@maps.example.test/api",
    "https://maps.example.test/api?token=secret",
    "https://maps.example.test/api#section",
  ]) {
    assert.throws(() => overpassEndpoint(endpoint));
  }
});

test("restricts Overpass query radius, filters, memory, time and count", () => {
  const query = makeOverpassQuery("cafes", {
    latitude: 3.15896,
    longitude: 101.71174,
  });
  assert.match(query, /\[timeout:6\]\[maxsize:8388608\]/);
  assert.match(
    query,
    /nwr\(around:1000,3.159,101.712\).*\["amenity"~"\^cafe\$"\]/,
  );
  assert.match(query, /out center 20;$/);
  assert.throws(() => makeOverpassQuery("__proto__", center));
  assert.throws(() =>
    makeOverpassQuery("cafes", { ...center, latitude: "0;out;" }),
  );
});

test("preserves source objects and filters duplicates and invalid or unrelated rows", () => {
  const places = parseOverpassPlaces(
    {
      elements: [
        node,
        node,
        {
          type: "way",
          id: 2,
          center: { lat: 3.159, lon: 101.713 },
          tags: { name: "Example café area", amenity: "cafe" },
        },
        { ...node, id: 3, lat: 90.5 },
        { ...node, id: 4, lat: 3.2 },
        { ...node, id: 5, type: "invalid" },
        { ...node, id: 6, tags: { name: "Another place", amenity: "mall" } },
        { ...node, id: 7, tags: { name: "  ", amenity: "cafe" } },
      ],
    },
    "cafes",
    center,
  );
  assert.deepEqual(places.map(({ id }) => id).sort(), [
    "osm:node:1",
    "osm:way:2",
  ]);
  assert.equal(
    places.find(({ id }) => id === "osm:way:2").source,
    "https://www.openstreetmap.org/way/2",
  );
  assert(places[0].distance <= places[1].distance);
});

test("separates empty results from runtime failure and rejects an oversized result", () => {
  assert.deepEqual(parseOverpassPlaces({ elements: [] }, "cafes", center), []);
  assert.throws(() =>
    parseOverpassPlaces(
      { elements: [], remark: "runtime error: timed out" },
      "cafes",
      center,
    ),
  );
  assert.throws(() =>
    parseOverpassPlaces(
      { elements: new Array(21).fill(node) },
      "cafes",
      center,
    ),
  );
});

test("sends only a bounded, credential-free POST and separates HTTP and body failures", async (t) => {
  const stub = t.mock.method(
    globalThis,
    "fetch",
    async (_endpoint, options) => {
      assert.equal(options.method, "POST");
      assert.equal(options.credentials, "omit");
      assert.equal(options.redirect, "error");
      assert.match(options.body.get("data"), /around:1000,3.159,101.712/);
      return Response.json({ elements: [node] });
    },
  );
  assert.equal(
    (await discoverPlaces("/api/overpass", "cafes", center)).length,
    1,
  );
  stub.mock.mockImplementation(async () => new Response(null, { status: 503 }));
  await assert.rejects(
    discoverPlaces("/api/overpass", "cafes", center),
    /request failed/,
  );
  stub.mock.mockImplementation(async () => new Response(" ".repeat(128_001)));
  await assert.rejects(
    discoverPlaces("/api/overpass", "cafes", center),
    /exceeded the limit/,
  );
});
