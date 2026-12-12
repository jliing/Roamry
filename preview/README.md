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

## Nearby places

The standalone preview reads OpenFreeMap's OpenMapTiles POI layer on demand for attractions, restaurants, cafés, shops and outdoor places. A search uses up to nine zoom-14 tiles around a point rounded to three decimals. Both map engines support this search. Coverage depends on mapped features in the returned tiles, especially at high latitudes. Results link to their map coordinates. The search ranks up to 20 named places by straight-line distance within one kilometre. [OpenFreeMap](https://openfreemap.org/) · [OpenMapTiles schema](https://openmaptiles.org/schema/#poi)

Set `ROAMRY_OVERPASS_URL` at build time to a same-origin path such as `/api/overpass` or an HTTPS interpreter operated or approved by the deployer. The endpoint must accept an Overpass form POST and return Overpass JSON. Cross-origin interpreters must grant CORS to the preview origin. The endpoint is public configuration, so keep it free of credentials.

Configured Overpass deployments use that interpreter for nearby data. Provide a bounded, rate-limited interpreter or relay before enabling it. The query runs only when requested, sends coordinates rounded to three decimal places, and limits discovery to 1 km and 20 named results. Results link to the original OSM objects and credit the OpenStreetMap contributors under ODbL. [Overpass public instance policy](https://dev.overpass-api.de/overpass-doc/en/preface/commons.html) · [OpenStreetMap data license](https://www.openstreetmap.org/copyright)
