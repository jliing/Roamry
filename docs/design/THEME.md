# Roamry public theme

Both GitHub Pages entry points load [tokens.css](../../preview/tokens.css) before [roamry.css](../../preview/roamry.css). The app uses the saved preference when present and otherwise checks the operating system at startup. The theme button sets `data-theme` on the document root and saves the choice in this browser. Light mode uses the root defaults. Dark mode overrides semantic roles only.

## Palette

| Token              | Value     | Purpose                                                          |
| ------------------ | --------- | ---------------------------------------------------------------- |
| Mist Purple        | `#7E748C` | Fixed brand accent, selected edges, hover cues, marker and route |
| Cool Silver        | `#C9CDD3` | Fixed chip surface, light dividers, dark supporting text         |
| Deep Mist Purple   | `#443B50` | Light headings, actions and links, dark cards                    |
| Soft Lavender Grey | `#A49BAD` | Dark control boundaries                                          |
| Ice Silver         | `#E6E8EC` | Light secondary panels, dark actions and links                   |
| Moonlight White    | `#F7F6F8` | Light background and dark text                                   |
| Ink Purple         | `#302B36` | Light text, dark background, chip text                           |
| Subtle Champagne   | `#C4B49A` | Reserved for decoration                                          |

Use the [design system](DESIGN_SYSTEM.md) to choose roles. Keep the first two values exact. The standalone [favicon](../../preview/roamry-icon.svg) repeats the brand color because the image has its own document. MapLibre and Leaflet read resolved marker, line and halo tokens when the app starts. Those three roles stay constant across modes. Changing themes keeps the original basemap selection and attribution.

## Contrast decisions

White on Mist Purple measures 4.41:1. Reserve that pair for the compass glyph and for white outlines around solid map overlays. Cool Silver on white measures 1.60:1 and is suitable for decorative dividers. Interactive fields use a stronger boundary. Selection combines color with an inset edge, weight or underline. Text labels describe loading, errors and weather alerts. Reduced motion keeps the loading ring still.

| Pair                           |   Light |    Dark |
| ------------------------------ | ------: | ------: |
| Primary action label on button |  9.81:1 | 11.23:1 |
| Supporting text on card        |  7.36:1 |  6.62:1 |
| Control border on card         |  4.41:1 |  3.96:1 |
| Focus ring on card             | 10.57:1 |  9.81:1 |

Run `node --test preview/tokens.test.mjs` to check unrounded ratios for text, hover, focus, status and graphic pairs. Error, success and weather warning roles have separate values in each mode. Meteorological effects retain their own colors. The [browser check](../../preview/tests/theme.browser.mjs) samples rendered controls and text at three widths. Review tile imagery, native widgets and transient states separately. These checks cover contrast and layout and do not certify the entire app against WCAG.
