# Roamry changelog

## Phase 7 · 2026-12-15

- Backport applicable TREK 5.3.0 access, identity, plugin, file and backup protections onto the 5.2.2 base. Review the [migration and restore checklist](docs/roamry/audit.md#security-delta) before upgrading a server.
- Patch React Router and the archive reader used by Capacitor. Check tracked credentials and both npm license inventories in CI. Fail workspace scans on high and critical findings.
- Run the Pages browser checks on changes to the root npm manifests or Node version.

## Phase 7 · 2026-12-14

- Retire public access to the obsolete backup. Preserve the V0.7 Pages application and its versioned rollback.
- Document the upstream security delta, locked npm licenses, network source obligations and full-app release gates.

## 2026-12-14 · V0.7 private travel journal

- Save daily notes, destinations, itinerary snapshots, compressed photos and travel stamps. Browse an album, recorded visits and offline stop maps with available route geometry.
- Print an itinerary or the full journal to PDF. Review and copy visit-only text separately.
- Keep existing browser records intact. Export, restore or delete local records. No automatic cloud upload.

## 2026-12-14 · Weather and trip dates

- Show current rain and snowfall, hourly temperature, precipitation probability and snow, and dated Open-Meteo forecasts. Missing dates remain unavailable.
- Offer optional NWS alert checks in covered areas, with original bulletins and a worldwide warning resource.
- Preview a sourced museum or park alternative and require explicit confirmation. Cancel or edit without applying the suggestion.

## 2026-12-14 · Deterministic day planner

- Plan a dated trip from sourced nearby places and favorites. Reserve meals and breaks, check supported opening windows and show required visits that could not fit.
- Edit visits, refresh one day without replacing others, or rebuild the trip. Use operator travel matrices when configured. Apply manually calculated route times only to the matching order and mode.
- Separate reported charges from the group budget and per-person allowance. Keep companion and dietary reminders local. Optional device AI can select an explanation style only.

## 2026-12-14 · Place discovery

- Distinguish similarly named global results and recognize legacy Creative Commons license identifiers while keeping HTTPS credit links.
- Search for addresses and named places by explicit submission, or keep city lookup local. Added multilingual categories, distance filters and browser-local favorites.
- Show source links and record dates, mapped addresses, websites, prices, hours and verified Wikimedia content when available. Explicitly label unknown fields. Keep map controls usable during a tile outage.

## 2026-12-14 · Regional routing

- Start and finish each day at a selected hotel, reorder visits with fixed endpoints and switch among validated two-point alternatives.
- Added optional directed Valhalla time sorting for operator deployments. The static site uses proximity sorting and explicit per-leg requests. Missing estimates never become zero-time journeys.
- Documented [engine requirements and service limits](docs/roamry/routing-operations.md) and [local three-mode results](docs/roamry/regional-benchmark.md).

## 2026-12-13 · V0.2 public theme

- Centralized Mist Purple and Cool Silver in the [public theme](docs/design/THEME.md). Applied accessible light and dark combinations to navigation, controls, cards, selection and loading states.
- Added contrasting outlines to route lines and selected markers while preserving both basemaps and their credits. Added contrast and responsive browser checks.

## 2026-12-12 · V0.2 · Smart navigation and global discovery

- Calculate driving, walking and cycling legs with Transitous or an operator's Valhalla. Search for public transport where schedules exist. Reorder up to seven stops and check segment estimates.
- Filter nearby or visible-map places by name and category. Inspect sourced opening hours, descriptions and eligible Wikimedia photos where available.
- Draft and edit up to seven days of nearby visits. Review optimized stop order, weather advice and optional on-device interest suggestions before calculating a day route.
- Publish versioned static assets and preserve old paths for cached pages. See the [development log](DEVELOPMENT_LOG.md).

## V0.1 · Public preview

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
