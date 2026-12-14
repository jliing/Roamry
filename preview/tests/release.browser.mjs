// Manual release check. Never run as scheduled CI or create automatic routing traffic.
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
const [base, revision, directory, live] = process.argv.slice(2);
if (!base || !revision || !directory)
  throw new Error("Specify base URL, revision and screenshot directory.");
await mkdir(directory, { recursive: true });
const proxy = process.env.HTTPS_PROXY || process.env.https_proxy;
for (const mobile of [false, true]) {
  const label = mobile ? "mobile" : "desktop";
  const browser = await chromium.launch({
    executablePath: process.env.ROAMRY_CHROMIUM || undefined,
    args: mobile
      ? ["--disable-webgl"]
      : [
          "--enable-webgl",
          "--use-angle=swiftshader",
          "--enable-unsafe-swiftshader",
        ],
    ...(proxy
      ? { proxy: { server: proxy, bypass: "localhost,127.0.0.1" } }
      : {}),
  });
  const page = await browser.newPage({
    locale: "en",
    isMobile: mobile,
    hasTouch: mobile,
    viewport: mobile
      ? { width: 390, height: 844 }
      : { width: 1365, height: 850 },
  });
  page.setDefaultTimeout(16000);
  const errors = [];
  const plans = [];
  const tiles = [];
  page.on("pageerror", (e) => {
    errors.push(String(e));
    console.log(e.message);
  });
  page.on("response", (r) => {
    const url = new URL(r.url());
    if (
      r.ok() &&
      ["tile.openstreetmap.org", "tiles.openfreemap.org"].includes(
        url.hostname,
      ) &&
      /\.(pbf|mvt|png)$/.test(url.pathname)
    )
      tiles.push(url.pathname);
    if (url.hostname === "api.transitous.org") {
      plans.push(r.status());
      console.log("MOTIS", r.status());
    }
  });
  const get = (s) => page.locator("#" + s);
  const checkWidth = async () =>
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  const shot = async (name, fullPage = false) =>
    page.screenshot({
      path: directory + "/" + label + "-" + name + ".png",
      fullPage,
    });
  const button = (name) => page.getByRole("button", { name, exact: true });
  try {
    for (const path of ["/", "/public/explore/"]) {
      const r = await page.goto(base + path, { waitUntil: "domcontentloaded" });
      assert.equal(r.status(), 200);
      assert(
        (await page.locator('a[href*="/tree/"]').getAttribute("href")).endsWith(
          revision,
        ),
      );
      await get("route-form").waitFor();
      console.log(label, path, r.status());
    }
    await get("city-query").fill("Kuala Lumpur");
    await button("Search").click();
    await button("Kuala Lumpur, Malaysia").click();
    await get("route-set-origin").click();
    await get("weather-panel").locator(".weather-temp").waitFor();
    await button("Zoom in").click();
    assert(tiles.length > 0);
    await get("discovery-category").selectOption("hotels");
    await button("Find nearby").click();
    const first = get("discovery-results").locator("button").first();
    await first.waitFor();
    console.log("real place", await first.innerText());
    await first.click();
    await get("discovery-details")
      .getByText("Check Wikipedia & Commons")
      .waitFor();
    const weather = get("weather-panel");
    await weather.locator(".weather-temp").waitFor();
    await weather.locator(".weather-hour").first().waitFor();
    assert.match(
      await weather.locator(".weather-amounts").innerText(),
      /Snowfall/,
    );
    assert.match(
      await weather.locator(".weather-hour").first().innerText(),
      /°C/,
    );
    assert.match(
      await weather.locator(".weather-hour").first().innerText(),
      /%/,
    );
    assert.equal(await get("check-nws").count(), 0);
    await weather
      .locator("..")
      .screenshot({ path: directory + "/" + label + "-weather.png" });
    await get("route-set-destination").click();
    await get("route-mode").selectOption("pedestrian");
    await checkWidth();
    assert.equal(plans.length, 0);
    if (live === "--request-one-route" && !mobile) {
      await get("route-form").locator("button[type=submit]").click();
      await page.waitForFunction(
        () =>
          document.querySelector("#route-status").innerText &&
          !document
            .querySelector("#route-status")
            .innerText.includes("Calculating"),
      );
      const text = await get("route-status").innerText();
      console.log(label, text);
      assert.match(text, /Walking.*Transitous estimate/);
      assert.deepEqual(plans, [200]);
      await page.waitForTimeout(900);
      await shot("live-route");
      await get("route-reverse").click();
      assert(await get("map-route-summary").isHidden());
    }
    await get("planner").locator("summary").click();
    await get("planner-days").selectOption("2");
    await get("planner-date").fill(
      new Intl.DateTimeFormat("sv-SE", {
        timeZone: "Asia/Kuala_Lumpur",
      }).format(new Date()),
    );
    await get("planner-party").fill("2");
    await get("planner-budgetAmount").fill("480");
    await get("planner-currency").fill("MYR");
    await get("planner-round-trip").check();
    await button("Build itinerary").click();
    await get("planner").locator("h3").first().waitFor();
    assert.equal(await get("planner").locator("h3").count(), 2);
    const days = get("planner").locator("[data-plan-day]");
    for (const card of await days.all()) {
      const forecast = await card.locator("[data-day-weather]").innerText();
      console.log(label, forecast);
      assert.match(forecast, /Open-Meteo.*°C.*%.*cm/);
    }
    const firstDay = await days.first().innerText();
    assert.match(await get("planner").innerText(), /120 MYR/);
    assert.match(firstDay, /Meal break/);
    assert.match(firstDay, /Travel times unavailable/);
    const sources = await days
      .locator("[data-visit]")
      .evaluateAll((links) => links.map((a) => a.href));
    assert(
      sources.length &&
        sources.every((url) =>
          url.startsWith("https://www.openstreetmap.org/"),
        ),
    );
    assert.equal(sources.length, new Set(sources).size);
    await days
      .first()
      .screenshot({ path: directory + "/" + label + "-day.png" });
    await days.last().locator("[data-regenerate]").click();
    await days.last().locator("[data-regenerate]:enabled").waitFor();
    assert.equal(await days.first().innerText(), firstDay);
    await button("Review stops in route planner").first().click();
    assert((await get("route-waypoints").locator("li").count()) >= 4);
    const hotel = await get("route-origin").innerText();
    assert.equal(hotel, await get("route-destination").innerText());
    assert.notEqual(hotel, "—");
    await get("route-optimize").click();
    await get("route-order-status")
      .filter({ hasText: "Local proximity" })
      .waitFor();
    assert(await get("route-order-hint").isHidden());
    assert.equal(hotel, await get("route-origin").innerText());
    assert.equal(hotel, await get("route-destination").innerText());
    assert.equal(
      plans.length,
      live === "--request-one-route" && !mobile ? 1 : 0,
    );
    await checkWidth();
    await get("route-waypoints").scrollIntoViewIfNeeded();
    await shot("hotel");
    await get("route-waypoints")
      .locator("li")
      .first()
      .getByText("Later")
      .click();
    await get("route-reverse").click();
    await get("route-clear").click();
    assert(await button("Calculate route").isDisabled());
    await checkWidth();
    await get("note-title").fill("Roamry 0.7 QA");
    await get("note-text").fill("Exploring Kuala Lumpur.");
    await get("journal-city").fill("Kuala Lumpur");
    await get("journal-country").fill("Malaysia");
    await get("journal-stamp").selectOption("visit");
    await get("journal-plan").check();
    await button("Save entry").click();
    const record = get("journal-list").locator(".journal-entry").first();
    await record.waitFor();
    await record.locator("summary").click();
    await checkWidth();
    await record.screenshot({ path: directory + "/" + label + "-journal.png" });
    await record.locator(".journal-share").click();
    const share = await get("share-preview").innerText();
    assert.doesNotMatch(share, /Exploring Kuala Lumpur|Roamry 0.7 QA/);
    assert(!share.includes(hotel));
    await get("share-close").click();
    // Capture actual Chromium print output instead of opening a system dialog.
    await page.evaluate(() => {
      window.print = () => {
        window.printReady = true;
      };
    });
    for (const [name, control] of [
      ["itinerary", record.locator(".journal-print-plan")],
      ["journal", get("journal-print")],
    ]) {
      await control.click();
      await page.waitForFunction(() => window.printReady);
      const pdf = await page.pdf({
        path: directory + "/" + label + "-" + name + ".pdf",
        format: "A4",
        printBackground: true,
      });
      assert.equal(pdf.subarray(0, 4).toString(), "%PDF");
      await page.evaluate(() => {
        window.printReady = false;
        window.dispatchEvent(new Event("afterprint"));
      });
    }
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.getByRole("heading", { name: "Roamry 0.7 QA" }).waitFor();
    page.once("dialog", (dialog) => dialog.accept());
    await button("Delete · Roamry 0.7 QA").click();
    await page
      .getByRole("heading", { name: "Roamry 0.7 QA" })
      .waitFor({ state: "hidden" });
    await get("language").selectOption("zh");
    await get("planner").locator("summary").click();
    await checkWidth();
    await get("language").selectOption("ms");
    await get("theme").click();
    await checkWidth();
    assert.deepEqual(errors, []);
    console.log(
      label,
      "tiles, weather, POI, route editing, planner, journal, languages passed",
    );
  } catch (error) {
    console.log((await page.locator("body").innerText()).slice(-1400));
    await shot("failure", true);
    throw error;
  } finally {
    await browser.close();
  }
}
