// Manual browser check for an already served build. No route or weather requests.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { chromium } from "playwright";

const [base, directory] = process.argv.slice(2);
if (!base || !directory)
  throw new Error("Specify a base URL and screenshot directory");
const root = base.replace(/\/+$/, "") + "/";
await mkdir(directory, { recursive: true });

// Inspect rendered UI on its actual CSS surfaces. The map renderer, overlays,
// decorative textures, disabled controls and native widgets are separate scopes.
function inspect() {
  const failures = [];
  const samples = { text: [], controls: [], focus: [] };
  const canvas = document
    .createElement("canvas")
    .getContext("2d", { willReadFrequently: true });
  const pixels = new Map();
  function rgb(color) {
    if (!pixels.has(color)) {
      canvas.clearRect(0, 0, 1, 1);
      canvas.fillStyle = color;
      canvas.fillRect(0, 0, 1, 1);
      pixels.set(color, canvas.getImageData(0, 0, 1, 1).data);
    }
    return pixels.get(color);
  }
  function over(color, base, opacity = 1) {
    const [r, g, b, a] = rgb(color);
    const alpha = (opacity * a) / 255;
    return [r, g, b].map((v, i) => v * alpha + base[i] * (1 - alpha));
  }
  const surfaces = new Map([[null, [255, 255, 255]]]);
  function surface(node) {
    if (!surfaces.has(node))
      surfaces.set(
        node,
        over(
          getComputedStyle(node).backgroundColor,
          surface(node.parentElement),
        ),
      );
    return surfaces.get(node);
  }
  function luminance(color) {
    const [r, g, b] = color
      .map((v) => v / 255)
      .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return r * 0.2126 + g * 0.7152 + b * 0.0722;
  }
  function ratio(a, b) {
    const x = luminance(a),
      y = luminance(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  }
  function record(node, kind, value, required) {
    samples[kind].push(value);
    if (value < required)
      failures.push([
        kind,
        node.id || node.className || node.textContent.trim().slice(0, 30),
        value,
        required,
      ]);
  }
  const doc = document.documentElement;
  const tokens = getComputedStyle(doc);
  const palette = Array.from(tokens)
    .filter((key) => key.startsWith("--"))
    .map((key) => tokens.getPropertyValue(key).trim().toUpperCase());
  for (const color of ["#7E748C", "#C9CDD3"])
    if (!palette.includes(color)) failures.push("Missing token " + color);
  for (const key of ["--route", "--marker"])
    if (tokens.getPropertyValue(key).trim().toUpperCase() !== "#7E748C")
      failures.push("Wrong map accent " + key);
  if (doc.scrollWidth > innerWidth) failures.push("Document overflow");
  for (const node of document.querySelectorAll(
    ".masthead, main, footer, .masthead *, main *, footer *",
  )) {
    if (
      !node.getClientRects().length ||
      node.closest("#map, :disabled, [aria-hidden='true']")
    )
      continue;
    const css = getComputedStyle(node);
    if (css.visibility !== "visible") continue;
    const bg = surface(node),
      outside = surface(node.parentElement);
    if (
      node.matches(
        ".card, .journal, .masthead, .map-frame, .workspace, .side, .preferences",
      ) &&
      node.scrollWidth > node.clientWidth + 1
    )
      failures.push("Overflow in " + node.className);
    const control = node.matches(
      "select, button, textarea, input:not([type=checkbox])",
    );
    if (
      control ||
      Array.from(node.childNodes).some(
        (n) => n.nodeType === Node.TEXT_NODE && n.textContent.trim(),
      )
    ) {
      const size = parseFloat(css.fontSize);
      const large =
        size >= 24 || (size >= (14 * 96) / 72 && Number(css.fontWeight) >= 700);
      record(
        node,
        "text",
        ratio(over(css.color, bg, Number(css.opacity)), bg),
        large ? 3 : 4.5,
      );
    }
    if (node.matches(":placeholder-shown") && node.placeholder) {
      const style = getComputedStyle(node, "::placeholder");
      record(
        node,
        "text",
        ratio(over(style.color, bg, Number(style.opacity)), bg),
        4.5,
      );
    }
    if (control) {
      const border = parseFloat(css.borderTopWidth)
        ? over(css.borderTopColor, bg)
        : bg;
      record(
        node,
        "controls",
        Math.max(ratio(border, outside), ratio(bg, outside)),
        3,
      );
    }
    if (node.matches(":focus-visible")) {
      record(
        node,
        "focus",
        parseFloat(css.outlineWidth)
          ? ratio(over(css.outlineColor, outside), outside)
          : 1,
        3,
      );
    }
  }
  const bounds = (selector) =>
    document.querySelector(selector).getBoundingClientRect();
  const map = bounds("#map"),
    side = bounds(".side");
  if (
    map.width < 200 ||
    map.height < 200 ||
    (innerWidth > 840 ? side.left < map.right : side.top < map.bottom)
  )
    failures.push("Map and sidebar layout");
  const minima = Object.fromEntries(
    Object.entries(samples).map(([kind, values]) => [
      kind,
      [values.length, Math.min(...values).toFixed(2)],
    ]),
  );
  return {
    failures,
    minima,
    map: [map.width, map.height],
    paper: surface(document.body),
  };
}

const proxy = process.env.HTTPS_PROXY || process.env.https_proxy;
for (const [label, width, height] of [
  ["desktop", 1365, 850],
  ["tablet", 768, 1024],
  ["phone", 390, 844],
]) {
  const browser = await chromium.launch({
    executablePath: process.env.ROAMRY_CHROMIUM || undefined,
    args:
      label === "phone"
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
  try {
    const page = await browser.newPage({
      viewport: { width, height },
      isMobile: width <= 840,
      hasTouch: width <= 840,
      locale: "en",
      colorScheme: "light",
      reducedMotion: "reduce",
    });
    page.setDefaultTimeout(25000);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const visit = async (path) => {
      const response = await page.goto(root + path, {
        waitUntil: "domcontentloaded",
      });
      assert.equal(response.status(), 200);
      await page.locator("#route-form").waitFor();
    };
    await visit("");
    let light;
    for (const mode of ["light", "dark"]) {
      if (mode === "dark") await page.locator("#theme").click();
      await page.locator("html[data-theme=" + mode + "]").waitFor();
      await page.waitForFunction((mode) => {
        const map = document.getElementById("map");
        const text = map.textContent;
        if (!/OpenStreetMap/.test(text)) return false;
        if (!map.querySelector("canvas"))
          return Array.from(map.querySelectorAll("img")).some(
            (img) => img.naturalWidth >= 256,
          );
        const urls = performance
          .getEntriesByType("resource")
          .map((r) => r.name);
        const style = mode === "light" ? "positron" : "dark";
        return (
          /OpenFreeMap/.test(text) &&
          urls.includes("https://tiles.openfreemap.org/styles/" + style) &&
          urls.some((url) => /\.(pbf|mvt)(\?|$)/.test(url))
        );
      }, mode);
      await page.evaluate(() => document.fonts.ready);
      await page.keyboard.press("Tab");
      await page.locator("#city-query").focus();
      const report = await page.evaluate(inspect);
      console.log(label, mode, JSON.stringify(report));
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({
        path: join(directory, label + "-" + mode + ".png"),
        fullPage: true,
      });
      assert.deepEqual(report.failures, []);
      for (const [kind, [count]] of Object.entries(report.minima))
        assert(count > 0, "No samples of " + kind);
      if (mode === "light") {
        light = report;
        assert.deepEqual(report.paper, [247, 246, 248]);
      } else {
        assert.notDeepEqual(report.paper, light.paper);
        assert.deepEqual(report.map, light.map);
      }
    }
    await visit("public/explore/");
    assert.equal(await page.locator("html").getAttribute("data-theme"), "dark");
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}
