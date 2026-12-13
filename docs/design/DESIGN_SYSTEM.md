# Roamry design system

This guide covers the [public app](../../preview/README.md) served at the project root and `public/explore/`. Both pages share one template. Use [THEME.md](THEME.md) for the palette and mode mappings. The signed-in client has its own appearance settings.

## Choosing a token

Define colors in [tokens.css](../../preview/tokens.css) and consume them in [roamry.css](../../preview/roamry.css). Match the role of the element first. A change to a button label should preserve the contrast of the label and the button as a pair.

| Element                    | Contributor guidance                                                                                                                                                                                                                                                       |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Navigation, page and cards | Use `--paper` for the page, `--card` for panels, `--ink` for body text and `--muted` for supporting text. Keep the language and theme controls within reach.                                                                                                               |
| Buttons and fields         | Pair `--action` with `--on-action`. Use `--control-border` for essential boundaries, `--line` for separators and `--focus` for keyboard focus.                                                                                                                             |
| Icons and selection        | Use `currentColor` for icons that follow a text label. Give icon-only controls an accessible name. Pair selection color with a visible check, marker or label and an appropriate native or ARIA state.                                                                     |
| Progress and feedback      | Use `data-state="loading"` with a localized status message. Keep the message visible when motion is reduced. Pair feedback with descriptive text and the matching `--error`, `--success` or `--warning` token. Clear stale states when a request finishes or is cancelled. |

Keep Mist Purple (`--mist-purple`, `#7E748C`) and Cool Silver (`--cool-silver`, `#C9CDD3`) unchanged. White text on Mist Purple measures **4.41:1**, below the 4.5:1 threshold for regular text. Mist Purple against Cool Silver measures **2.76:1**, below the 3:1 threshold for an essential control boundary. Use a higher-contrast role token or a contrasting outline in these contexts.

## Layout and maps

- Preserve the map, side panels and journal in their existing order. At 840 px and below the map sits above the controls. At 530 px and below the panels and journal use a single column. Let long place names, route details and translated labels wrap.
- Keep `--route` and `--marker` in Mist Purple. Use `--map-halo` to separate overlays from variable tile backgrounds. Check a dense street grid and a low-detail area on both MapLibre and the Leaflet fallback. Preserve the provider styles, zoom controls and attribution links.
- Keep weather overlays clear of controls and honor the effects switch and `prefers-reduced-motion`. Describe hazardous weather in text even when effects are off.
- Retain the OpenStreetMap credit, source links, provider notices and per-image credits. Every published build must link to its corresponding source and include the [AGPL license](../../LICENSE) and [third-party notices](../../NOTICE.md).

## Verification before and after publication

From the repository root, set `BASE_URL` to the served project root without a trailing slash, `REVISION` to the full source SHA in the artifact and `SCREENSHOT_DIR` to a fresh output directory. Follow the [deployment and rollback guide](../DEPLOY.md) for building and serving the candidate.

```sh
node preview/tests/theme.browser.mjs "$BASE_URL" "$SCREENSHOT_DIR/theme"
node preview/tests/release.browser.mjs "$BASE_URL" "$REVISION" "$SCREENSHOT_DIR/release"
```

1. Check both entry points for HTTP 200 and the expected source link. Inspect desktop, tablet and phone layouts in both modes. Test theme persistence, keyboard navigation, reduced motion and long labels in English, Chinese and Malay.
2. Measure actual foreground and background pairs in default, hover, selected, focus and feedback states. Apply [WCAG AA text contrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) of at least 4.5:1 for regular text and 3:1 for large text. Check [essential controls and graphical cues](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html) at 3:1 against adjacent colors. Compare unrounded values. Inspect map overlays and attribution visually as tile content changes.
3. Verify map movement, city and nearby search, route drawing and clearing, weather, and journal persistence after reload. Request a route deliberately under the [provider usage rules](../roamry/navigation-v02.md). Keep public route requests out of scheduled tests.
4. Wait for map tiles and labels to settle in both modes before archiving a screenshot. A successful tile response alone does not confirm a complete frame. Record the tested revision, checks, captures and any limits in the [development log](../../DEVELOPMENT_LOG.md). A contrast result applies to the tested combinations only.
