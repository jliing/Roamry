# Roamry changelog

## Unreleased

- Published the [public MVP](https://jliing.github.io/Roamry/) and [direct explore link](https://jliing.github.io/Roamry/public/explore/) from the root of `gh-pages`, resolving the GitHub Pages 404. Recorded the [verified release and screenshots](docs/HANDOFF.md) and [rollback steps](docs/DEPLOY.md).
- Added nearby attractions, dining, cafés, shopping and outdoor discovery from OpenFreeMap's real POI layer, with optional operator-provided Overpass, source links and bounded queries.
- Added opt-in guest place search through a configured Nominatim instance. It runs on submit, credits OpenStreetMap, and distinguishes no results from provider unavailability.
- Moved the S3 contract check to a license-free test fixture and updated three runtime dependency floors.
- Added the Roamry guest map with opt-in geolocation and English, simplified Chinese, and Bahasa Melayu copy.
- Established the `develop` workflow and documented the upstream baseline, data providers, and public-release gates.
- Added a standalone public preview with OpenFreeMap, worldwide GeoNames city search, Open-Meteo weather and browser-local travel notes.
- Added an attributed OpenStreetMap raster fallback for browsers without WebGL2, and documented static hosting and rollback.
- Added opt-in Valhalla routes for two verified cities, plus a dated Kuala Lumpur to Petaling Jaya route with distance, estimated duration, travel mode, toll notice and real geometry on both map engines.
- Added map-wide sunshine, rain, snow and cloud effects for real current conditions, with a persistent switch and reduced-motion support.
- Upstream baseline is TREK 5.2.2 at [`a4446f1`](https://github.com/liketrek/TREK/commit/a4446f16bed419279182f02a2684d737cdb01b2e). See [upstream release history](https://github.com/liketrek/TREK/releases) for earlier changes.
