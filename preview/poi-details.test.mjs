import assert from "node:assert/strict";
import test from "node:test";
import { extractDetails, matchArticle, readPhoto } from "./poi-details.mjs";

const place = {
  label: "Local name",
  latitude: 3.145,
  longitude: 101.681,
  details: extractDetails({ "name:en": "Example Park" }),
};
const article = {
  title: "Example Park",
  pageid: 42,
  ns: 0,
  coordinates: [{ lat: 3.1451, lon: 101.681, globe: "earth" }],
  extract: "A park",
  pageimage: "Test_Park.jpg",
  pageprops: { wikibase_item: "Q99" },
};
const response = (...pages) => ({ query: { pages } });

test("only keeps bounded mapped facts and eligible name aliases", () => {
  const details = extractDetails({
    opening_hours: "Mo-Fr 09:00-12:00",
    description: "  A green  park ",
    "name:en": "Park",
    wikidata: "Q42",
    website: "invalid",
  });
  assert.deepEqual(details, {
    address: "",
    website: "",
    price: "",
    hours: "Mo-Fr 09:00-12:00",
    intro: "A green park",
    names: ["Park"],
    qid: "Q42",
  });
  assert.deepEqual(
    extractDetails({
      opening_hours: 24,
      description: "a".repeat(801),
      wikidata: "Q42;Q55",
    }),
    {
      address: "",
      website: "",
      price: "",
      hours: "",
      intro: "",
      names: [],
      qid: "",
    },
  );
});

test("requires a unique nearby article and matching name or authoritative QID", () => {
  assert.equal(matchArticle(response(article), place).pageId, 42);
  assert.equal(
    matchArticle(response({ ...article, title: "Another Park" }), place),
    undefined,
  );
  assert.equal(
    matchArticle(response(article, { ...article, pageid: 43 }), place),
    undefined,
  );
  assert.equal(
    matchArticle(
      response({
        ...article,
        coordinates: [{ lat: 3.147, lon: 101.681, globe: "earth" }],
      }),
      place,
    ),
    undefined,
  );
  const identified = (qid) => ({
    ...place,
    details: extractDetails({ wikidata: qid }),
  });
  assert.equal(matchArticle(response(article), identified("Q98")), undefined);
  assert.equal(
    matchArticle(response(article), identified("Q99")).file,
    "Test_Park.jpg",
  );
  assert.equal(
    matchArticle(response(article), { ...place, latitude: "3.145" }),
    undefined,
  );
});

const image = {
  thumburl:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/12/Test_Park.jpg/500px-Test_Park.jpg",
  extmetadata: {
    LicenseShortName: { value: "CC BY-SA 4.0" },
    LicenseUrl: { value: "https://creativecommons.org/licenses/by-sa/4.0/" },
    Artist: { value: '<a href="https://example.invalid">Photographer</a>' },
  },
};
const photo = (data) =>
  readPhoto(
    response({
      pageid: 77,
      ns: 6,
      title: "File:Test Park.jpg",
      imagerepository: "local",
      imageinfo: [data],
    }),
    "Test_Park.jpg",
  );

test("requires attributable free Commons photos, strips author markup and rejects unsafe thumbnails", () => {
  assert.equal(photo(image).artist, "Photographer");
  const canonical = image.extmetadata.LicenseUrl.value;
  assert.equal(
    photo({
      ...image,
      extmetadata: {
        ...image.extmetadata,
        LicenseUrl: { value: canonical.slice(0, -1) },
      },
    }).licenseUrl,
    canonical,
  );
  assert.equal(photo(image).source, "https://commons.wikimedia.org/?curid=77");
  for (const edit of [
    { Artist: undefined },
    { LicenseShortName: { value: "CC BY-NC 4.0" } },
    { LicenseUrl: { value: "javascript:test" } },
    { Restrictions: { value: "personality" } },
  ])
    assert.equal(
      photo({ ...image, extmetadata: { ...image.extmetadata, ...edit } }),
      undefined,
    );
  for (const thumburl of [
    "https://example.org/wikipedia/commons/thumb/file.jpg",
    "javascript:bad()",
    "data:image/png,123",
    "https://upload.wikimedia.org@invalid.example.com/x.jpg",
  ]) {
    assert.equal(photo({ ...image, thumburl }), undefined);
  }
});

test("legacy Commons license metadata is canonicalized without trusting different terms or hosts", () => {
  const legacy = (LicenseUrl) =>
    photo({
      ...image,
      extmetadata: {
        ...image.extmetadata,
        LicenseShortName: { value: "CC BY-SA 3.0" },
        LicenseUrl: { value: LicenseUrl },
      },
    });
  assert.equal(
    legacy("http://creativecommons.org/licenses/by-sa/3.0/").licenseUrl,
    "https://creativecommons.org/licenses/by-sa/3.0/",
  );
  for (const url of [
    "http://creativecommons.org/licenses/by/3.0/",
    "http://creativecommons.org/licenses/by-sa/4.0/",
    "http://creativecommons.org.example.com/licenses/by-sa/3.0/",
    null,
  ])
    assert.equal(legacy(url), undefined);
});
