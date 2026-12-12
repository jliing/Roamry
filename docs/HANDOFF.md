# Roamry handoff · 2026-12-12

[Public home](https://jliing.github.io/Roamry/) · [Explore](https://jliing.github.io/Roamry/public/explore/) · [Backup](https://roamry-travel.surekite130.chatgpt.site/) · [Deploy and roll back](DEPLOY.md)

## Release record

GitHub Pages serves [artifact 51ba58d](https://github.com/jliing/Roamry/commit/51ba58d203529af77cd98c207159b2c8deadc04e) from the root of `gh-pages`. Both hosts link to [source e3de4ae](https://github.com/jliing/Roamry/tree/e3de4aef547317878c16df30051b9d3b1d4afa09). The backup has its own browser storage. Use the same host and browser to revisit your journal.

[PR #1](https://github.com/jliing/Roamry/pull/1) and [PR #2](https://github.com/jliing/Roamry/pull/2) established the anonymous map and opt-in geocoder. [PR #3](https://github.com/jliing/Roamry/pull/3) merged at `225a620` after browser checks on the public backup. Weather [#4](https://github.com/jliing/Roamry/pull/4), routing [#5](https://github.com/jliing/Roamry/pull/5) and nearby places [#6](https://github.com/jliing/Roamry/pull/6) merged into `develop` at `204723c`, `449aa9b` and `b7853fb` respectively. The release branch `main` remains unchanged.

## What caused the 404

The GitHub Pages project URL returned GitHub's “Site not found” response and the Pages API returned 404. There was no published Pages site. The integration received 403 attempting to configure Pages via the API. Pushing the dedicated artifact branch activated branch publishing. GitHub then reported the site built from `gh-pages` at `/`. Both entry points use project-relative assets and physical index files.

The old forwarded port 3000 and owner-only backup returned 401 to anonymous requests. The backup now has public access. No trace identifies the URL of the original user-reported 404. Owner access blocked the previous public browser check and a separate HEAD investigation reached its usage limit. The available records do not establish the cause of the entire earlier idle period.

## Browser evidence

Fresh Chromium contexts at 1365 × 850 and 390 × 844 opened both hosts without signing in. Home and explore returned HTTP 200, including navigation from the path without a trailing slash. Checks covered live OpenFreeMap tiles, zoom, GeoNames search, real Open-Meteo conditions and six hourly forecasts, reduced motion, the effects switch, language and dark mode, and a test journal entry after reload. The mobile check used a touch viewport. GitHub Pages also returned all five nearby categories around Kuala Lumpur. Results are bounded by distance and count. Coverage varies with OpenStreetMap data.

- [Desktop](roamry/verification/desktop.png) and [mobile](roamry/verification/mobile.png) show the public map, weather and browser-local test entry.
- [Public saved route](roamry/verification/route-mobile.png) shows the no-WebGL2 fallback. The route also rendered on the vector map. The dated Valhalla estimate for driving from Kuala Lumpur to Petaling Jaya is 14.695 km and 24 min 7 sec, including toll roads.
- [Local live request](roamry/verification/local-valhalla.png) shows a separate browser calculation through a single-request test relay. Valhalla returned 426 shape points. The browser regression also checks provider failure and unavailable routes.

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL. Vector maps use [OpenFreeMap](https://openfreemap.org/) and [OpenMapTiles](https://openmaptiles.org/). City data © [GeoNames](https://www.geonames.org/), weather by [Open-Meteo](https://open-meteo.com/), both [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). [Routing service terms](https://www.fossgis.de/arbeitsgruppen/osm-server/nutzungsbedingungen/#english-version)

## Stopping point and next action

The public MVP is running. Public on-demand routing is paused because no approved operator endpoint or public operator email for a rate-limited FOSSGIS relay has been supplied. The public build clearly labels its stored result and unavailable live service. No paid service was provisioned.

1. Obtain an operator-controlled HTTPS Valhalla endpoint, for example a regional self-hosted deployment on existing hardware. Alternatively arrange a non-commercial relay with a reachable public operator email and a single global budget of at most one request per second, subject to the FOSSGIS terms. Keep secrets on the relay.
2. Run the [routing browser test](../preview/README.md#route-service) in its own build directory. Build a separate clean release with `ROAMRY_VALHALLA_ROUTE_URL` pointing at the permitted service. Allow the preview origins in the service's CORS policy. Verify a fresh city pair, geometry and estimates, then an unavailable route.
3. Follow [DEPLOY.md](DEPLOY.md) and confirm the public footer revision and screenshots before updating this record. Keep transport Phase 8 cancelled. The [optional AI assessment](../ROADMAP.md#durable-guest-preview) is for a later stage with validated route inputs.
