import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const css = readFileSync(new URL("./tokens.css", import.meta.url), "utf8");
function declarations(selector) {
  const block = css.split(selector + " {")[1].split("}")[0];
  return Object.fromEntries(
    Array.from(block.matchAll(/--([\w-]+):\s*([^;]+);/g), ([, name, value]) => [
      name,
      value,
    ]),
  );
}
const light = declarations(":root");
const dark = { ...light, ...declarations(':root[data-theme="dark"]') };

function luminance(hex) {
  assert.match(hex, /^#[0-9a-f]{6}$/i);
  const [r, g, b] = hex
    .slice(1)
    .match(/../g)
    .map((pair) => {
      const x = parseInt(pair, 16) / 255;
      return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
    });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

for (const [name, palette] of Object.entries({ light, dark })) {
  test(name + " theme preserves brand colors and WCAG AA contrast", () => {
    function resolve(role) {
      const value = palette[role];
      const alias = /^var\(--([\w-]+)\)$/.exec(value);
      return alias ? resolve(alias[1]) : value;
    }
    function check(foreground, background, minimum = 4.5) {
      const a = luminance(resolve(foreground));
      const b = luminance(resolve(background));
      const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      assert.ok(
        ratio >= minimum,
        foreground + " on " + background + " = " + ratio,
      );
    }
    for (const role of ["mist-purple", "route", "marker", "brand", "selected"])
      assert.equal(resolve(role), "#7E748C");
    assert.equal(resolve("cool-silver"), "#C9CDD3");
    assert.equal(resolve("chip"), "#C9CDD3");
    for (const surface of ["paper", "card", "secondary"]) {
      for (const text of [
        "ink",
        "heading",
        "muted",
        "link",
        "warning",
        "error",
        "success",
      ])
        check(text, surface);
      for (const cue of [
        "control-border",
        "focus",
        "loading",
        "action",
        "action-hover",
      ])
        check(cue, surface, 3);
    }
    check("chip-text", "chip");
    check("on-action", "action");
    check("on-action", "action-hover");
    check("brand-icon", "brand", 3);
    check("selected", "secondary", 3);
    check("route", "map-halo", 3);
    check("marker", "map-halo", 3);
  });
}
