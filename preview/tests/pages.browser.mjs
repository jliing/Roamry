// Public deployment smoke check. No user account, browser profile, API key or provider requests.
import assert from "node:assert/strict";
import { chromium } from "playwright";

const base = "https://jliing.github.io/Roamry/";
const browser = await chromium.launch({
  executablePath: process.env.ROAMRY_CHROMIUM || undefined,
  args: ["--disable-webgl"],
});
try {
  const seen = new Set();
  for (const [width, height] of [[1365, 850], [390, 844]]) {
    const page = await browser.newPage({
      viewport: { width, height },
      locale: "en",
      isMobile: width < 500,
      hasTouch: width < 500,
      serviceWorkers: "block",
    });
    await page.route("**/*", (route) =>
      route.request().url().startsWith(base) ? route.continue() : route.abort(),
    );
    for (const suffix of ["", "public/explore/"]) {
      const url = base + suffix;
      const response = await page.goto(url, { waitUntil: "domcontentloaded" });
      assert.equal(response?.status(), 200);
      assert.equal(page.url(), url);
      const source = page.locator('footer a[href*="/tree/"]');
      const href = await source.getAttribute("href");
      assert.match(href, /^https:\/\/github\.com\/jliing\/Roamry\/tree\/[0-9a-f]{40}$/);
      seen.add(href);
      const release = base + "releases/" + href.split("/").pop() + "/";
      assert.equal(await page.locator('script[type="module"]').evaluate((s) => s.src), release + "app.mjs");
      for (const name of ["LICENSE.txt", "NOTICES.txt"]) {
        const link = page.locator('footer a[href$="' + name + '"]');
        assert.equal(await link.evaluate((a) => a.href), release + name);
      }
      await page.waitForFunction(() => Boolean(document.getElementById("journal-date").value));
      for (const lang of ["en", "zh", "ms"]) {
        await page.locator("#language").selectOption(lang);
        await page.locator("#theme").click();
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        for (const selector of ["#map", "#journal-form", "footer a"]) {
          const box = await page.locator(selector).first().boundingBox();
          assert.ok(box && box.width > 0 && box.x >= -1 && box.x + box.width <= width + 1, selector);
        }
      }
      console.log(width, url, response.status(), href);
    }
    await page.close();
  }
  assert.equal(seen.size, 1);
} finally {
  await browser.close();
}
