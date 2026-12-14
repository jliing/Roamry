// Offline only. These private canaries and synthetic places never leave Chromium.
import assert from "node:assert/strict";
import { resolve, sep } from "node:path";
import test from "node:test";
import { chromium } from "playwright";

const origin = "https://roamry.test";
const dist = resolve(process.env.ROAMRY_JOURNAL_TEST_DIST ?? "preview/dist");
const legacyKey =
  "roamry-preview.journal.v1:5ae8d260-27c9-4f56-8224-8772c00722df";
const legacy = {
  title: "PrivateLegacy",
  note: "旧手账 · Selamat pagi!\n<img src='/PrivateNote'>",
  location: {
    latitude: 8.124567,
    longitude: 102.965432,
    label: "PrivatePlace",
  },
  createdAt: Date.UTC(2025, 1, 22),
};
const privateData =
  /Private(?:Legacy|Note|Hotel|Place|Diet|Trip|City|Country|Photo|Pixel)|8\.1245|102\.9654|data:image/i;
const favorites = [
  {
    id: "geonames:1",
    provider: "GeoNames",
    source: "https://www.geonames.org/1/",
    label: "Sample City",
    latitude: 3,
    longitude: 101,
    category: "city",
    details: { names: [] },
  },
  {
    id: "osm:node:1",
    source: "https://www.openstreetmap.org/node/1",
    provider: "Overpass",
    label: "PrivateHotel",
    category: "hotels",
    latitude: 3.0001,
    longitude: 101,
    details: { names: [], hours: "24/7" },
  },
];
const rows = Array.from({ length: 10 }, (_, i) => ({
  type: "node",
  id: i + 2,
  lat: 3.001 + i * 0.0005,
  lon: 101,
  tags: {
    name: "Sample visit " + i,
    ...(i % 2 ? { amenity: "cafe" } : { tourism: "attraction" }),
  },
}));

async function intercept(page, errors) {
  page.setDefaultTimeout(10000);
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("dialog", (dialog) => dialog.accept());
  await page.route("**/*", (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (
      [url.href, request.postData(), JSON.stringify(request.headers())].some(
        (v) => privateData.test(v),
      )
    )
      errors.push("Private journal data in a request");
    if (url.origin !== origin) return route.abort();
    if (url.pathname === "/discovery-config.mjs")
      return route.fulfill({
        contentType: "text/javascript",
        body: 'export const discoveryUrl="/api/overpass", photonUrl=null;',
      });
    if (url.pathname === "/routing-config.mjs")
      return route.fulfill({
        contentType: "text/javascript",
        body: "export const routeEndpoint=null, matrixEndpoint=null;",
      });
    if (url.pathname === "/api/overpass")
      return route.fulfill({ json: { elements: rows } });
    const file = resolve(
      dist,
      url.pathname === "/" ? "index.html" : "." + url.pathname,
    );
    if (!file.startsWith(dist + sep)) return route.abort();
    return route.fulfill({
      path: file,
      ...(file.endsWith(".mjs") ? { contentType: "text/javascript" } : {}),
    });
  });
}

test("migrate once, preserve a trip and album, share only the plan and restore atomically", async (t) => {
  const browser = await chromium.launch({
    executablePath: process.env.ROAMRY_CHROMIUM || undefined,
    args: ["--disable-webgl", "--host-resolver-rules=MAP * ~NOTFOUND"],
  });
  t.after(() => browser.close());
  const options = {
    locale: "en",
    reducedMotion: "reduce",
    serviceWorkers: "block",
  };
  const page = await browser.newPage({
    ...options,
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const errors = [];
  await intercept(page, errors);
  await page.addInitScript(
    ({ key, old, places }) => {
      if (!sessionStorage.seeded) {
        sessionStorage.seeded = "true";
        localStorage.setItem(key, JSON.stringify(old));
        localStorage.setItem("roamry.favorites.v1", JSON.stringify(places));
      }
      window.print = () => {
        window.dispatchEvent(new Event("beforeprint"));
        const sheet = document.querySelector("#journal-paper");
        window.printout = {
          text: document.body.innerText,
          photos: sheet.querySelectorAll("img").length,
        };
        window.dispatchEvent(new Event("afterprint"));
      };
      Object.defineProperty(navigator, "clipboard", {
        value: {
          writeText: async (text) => {
            window.copied = text;
          },
        },
      });
    },
    { key: legacyKey, old: legacy, places: favorites },
  );
  const get = (id) => page.locator("#" + id);
  const list = get("journal-list");
  const records = list.locator(".journal-entry");
  const old = records.filter({ hasText: legacy.title });
  const trip = records.filter({ hasText: "PrivateTrip" });
  async function backup(tab = page) {
    const next = tab.waitForEvent("download");
    await tab.locator("#journal-backup").click();
    const download = await next;
    const data = Buffer.concat(
      await (await download.createReadStream()).toArray(),
    );
    await download.delete();
    const dataSet = JSON.parse(data.toString());
    // IndexedDB iterates by primary key after the first restore.
    dataSet.entries.sort((a, b) => a.id.localeCompare(b.id));
    return dataSet;
  }
  const restore = (data) =>
    get("journal-restore").setInputFiles({
      name: "journal.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(data)),
    });
  await page.goto(origin);
  await old.waitFor();
  assert((await old.textContent()).includes(legacy.note));
  assert.equal(await old.locator("img").count(), 0);
  await page.reload();
  await old.waitFor();
  assert.equal(await records.count(), 1);
  assert.equal(
    await page.evaluate((key) => localStorage.getItem(key), legacyKey),
    JSON.stringify(legacy),
  );
  await page.locator("#favorites summary").click();
  await get("favorite-list").getByText("Sample City").click();
  await page.locator("#planner summary").click();
  await get("planner-days").selectOption("2");
  await get("planner-date").fill("2031-06-09");
  await get("planner-lodging").selectOption(favorites[1].id);
  await get("planner-diet").fill("PrivateDiet");
  await page.locator("#planner form button[type=submit]").click();
  await page.locator('[data-plan-day="1"] [data-visit]').first().waitFor();

  const png = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 20;
    canvas.getContext("2d").fillRect(0, 0, 10, 10);
    return canvas.toDataURL().split(",")[1];
  });
  await get("note-title").fill("PrivateTrip");
  await get("note-text").fill("PrivateNote\n🌊");
  await get("journal-date").fill("2031-06-09");
  await get("journal-city").fill("PrivateCity");
  await get("journal-country").fill("PrivateCountry");
  await get("journal-stamp").selectOption("culture");
  await get("journal-photos").setInputFiles({
    name: "PrivatePhoto.png",
    mimeType: "image/png",
    buffer: Buffer.from(png, "base64"),
  });
  assert.equal(await get("attach-place").isChecked(), false);
  assert.equal(await get("journal-plan").isChecked(), false);
  await get("attach-place").check();
  await get("journal-plan").check();
  await page.locator("#journal-form button[type=submit]").click();
  await trip.waitFor();
  await page.reload();
  await trip.waitFor();
  assert.equal(await records.count(), 2);
  assert.equal(await trip.locator("svg").count(), 2);
  assert.match(await get("journal-stats").textContent(), /\b1\b/);
  await page.locator("#journal-gallery summary").click();
  const photo = get("journal-album").locator("img");
  assert.equal(await photo.count(), 1);
  await photo.evaluate((image) => image.decode());
  await photo.click();
  await get("journal-photo")
    .locator("img")
    .evaluate((img) => img.decode());
  await get("photo-close").click();
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );

  await trip.locator(".journal-share").click();
  const share = get("share-preview");
  await share.waitFor();
  const preview = await share.textContent();
  assert.match(preview, /Sample visit/);
  assert.match(preview, /2031-06-09/);
  assert.match(preview, /2031-06-10/);
  assert.doesNotMatch(preview, privateData);
  assert.doesNotMatch(preview, /3\.0001|Sample City/);
  assert.equal(await page.evaluate(() => window.copied), undefined);
  await get("share-copy").click();
  assert.equal(await page.evaluate(() => window.copied), preview);
  if (await get("share-close").isVisible()) await get("share-close").click();
  assert.equal(page.url(), origin + "/");
  // Invoke the actions directly in print media. Check the entire rendered
  // page so a leaked note outside the designated PDF sheet fails this test.
  await page.emulateMedia({ media: "print" });
  await trip
    .locator(".journal-print-plan")
    .evaluate((button) => button.click());
  await page.waitForFunction(() => window.printout);
  const planPdf = await page.evaluate(() => window.printout);
  assert.match(planPdf.text, /Sample visit/);
  assert.doesNotMatch(
    planPdf.text,
    /PrivateLegacy|PrivateNote|PrivateDiet|PrivateTrip/,
  );
  assert.equal(planPdf.photos, 0);
  await get("journal-print").evaluate((button) => button.click());
  await page.waitForFunction(() => window.printout?.photos);
  const journalPdf = await page.evaluate(() => window.printout);
  assert.match(journalPdf.text, /PrivateNote/);
  assert.match(journalPdf.text, /PrivateLegacy/);
  assert.equal(journalPdf.photos, 1);
  await page.emulateMedia({ media: "screen" });

  const saved = await backup();
  const entry = saved.entries.find((row) => row.title === "PrivateTrip");
  assert.equal(saved.entries.length, 2);
  assert.deepEqual(
    saved.entries.find((row) => row.title === legacy.title).location,
    legacy.location,
  );
  assert.equal(entry.stamp, "culture");
  assert.equal(entry.city, "PrivateCity");
  assert.equal(entry.country, "PrivateCountry");
  assert.equal(entry.location.label, "Sample City");
  assert.match(entry.photos[0], /^data:image\/jpeg;base64,/);
  assert.deepEqual(
    entry.plan.days.map((day) => day.date),
    ["2031-06-09", "2031-06-10"],
  );

  // Each Chromium profile has independent browser storage, even at the same URL.
  const other = await browser.newPage(options);
  await intercept(other, errors);
  await other.goto(page.url());
  await other.locator("#journal-list .journal-empty").waitFor();
  assert.doesNotMatch(await other.locator("body").textContent(), privateData);
  // Restricted storage should never strand pre-existing notes.
  await other.evaluate(
    ([key, entry]) => localStorage.setItem(key, JSON.stringify(entry)),
    [legacyKey, legacy],
  );
  await other.addInitScript(() => {
    Object.defineProperty(window, "indexedDB", { value: undefined });
  });
  await other.reload();
  await other.getByRole("heading", { name: legacy.title }).waitFor();
  assert.equal((await backup(other)).entries[0].note, legacy.note);
  await other.close();

  await old.getByRole("button", { name: "Delete · " + legacy.title }).click();
  await old.waitFor({ state: "hidden" });
  await page.reload();
  await trip.waitFor();
  assert.equal(await records.count(), 1);
  assert.equal(
    await page.evaluate((key) => localStorage.getItem(key), legacyKey),
    null,
  );
  await get("journal-clear").click();
  await list.locator(".journal-empty").waitFor();
  assert.equal(await photo.count(), 0);
  await page.reload();
  await list.locator(".journal-empty").waitFor();

  const unsafe = structuredClone(saved);
  unsafe.entries.at(-1).photos = ["https://roamry.test/PrivatePixel"];
  await restore(unsafe);
  await page.locator('#journal-status[data-state="error"]').waitFor();
  assert.equal(await records.count(), 0, "no partial writes on invalid import");
  await restore(saved);
  await old.waitFor();
  await trip.waitFor();
  assert.deepEqual(await backup(), saved);
  const conflicting = structuredClone(saved);
  conflicting.entries[0].note = "Overwrite attempt";
  await restore(conflicting);
  await page.locator('#journal-status[data-state="error"]').waitFor();
  assert.deepEqual(await backup(), saved, "conflicts never overwrite a note");
  assert.deepEqual(errors, []);
});
