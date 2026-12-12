# Roamry standalone preview

The preview is an independent static entry in the Roamry source tree. It serves the same interactive guest UI on `/` and `/public/explore`, with three languages, light and dark maps, optional browser location, city search, current weather, six hourly forecasts and browser-local journal entries. Journal entries can be attached to a selected location and revisited on the map.

Build after installing the repository's locked npm dependencies. The data build needs `curl` and `unzip`.

```sh
node --test preview/city-search.test.mjs preview/weather.test.mjs
node preview/build.mjs
```

The build copies the pinned BSD-3-Clause MapLibre and BSD-2-Clause Leaflet assets and licenses from the installed workspace. The standalone bundle ships the preview UI and its map engines. The footer links to the exact source commit and bundled notices. Build from a clean commit into a new empty output directory for a deployable artifact.

OpenFreeMap serves live vector tiles with map attribution. Browsers without WebGL2 use attributed standard OpenStreetMap raster tiles for interactive viewing. The build obtains the CC BY 4.0 GeoNames city archive from its official download and records the input checksum in the index. City queries run locally against that index. Weather requests send rounded selected coordinates to Open-Meteo, whose free endpoint is limited to non-commercial use. The forecast panel labels modelled current conditions separately from future hours. The transport panel reports that live data is unavailable. [OSM tile usage policy](https://operations.osmfoundation.org/policies/tiles/)

See the [deployment guide](../docs/DEPLOY.md) for the current hosted entry, GitHub Pages and Cloudflare Pages setup, and rollback. The full Nest and SQLite application requires a separate persistent host and review of its shipped licenses and assets. [Source audit](../docs/roamry/audit.md) · [Provider research](../docs/roamry/providers.md)
