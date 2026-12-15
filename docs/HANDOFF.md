# Roamry handoff · 2026-12-15

[Public home](https://jliing.github.io/Roamry/) · [Explore](https://jliing.github.io/Roamry/public/explore/) · [Deploy and roll back](DEPLOY.md)

## Phase 7 stop point

Stop at the founder's requested phase boundary. [Security changes](https://github.com/jliing/Roamry/pull/23) merged into develop at `4011f271`. See [validation](../DEVELOPMENT_LOG.md) and the [audit](roamry/audit.md). Production remains the same static V0.7 Pages artifact `15cbac1` with public source `31666fc`. The old backup is owner-only. No private records moved.

On authorized resumption, fetch the latest develop and check for new work. Resolve React Leaflet and Mapbox distribution terms and review the remaining moderate npm findings before an authenticated release. Complete target-specific native and image license inventories and rehearse signup migration and restore on an isolated copy before operating an account server. Keep secrets out of the source offer. No new host was provisioned.

## V0.2 · Destination weather

[Weather and confirmation](../preview/README.md#weather-and-itinerary-changes) · [Release history](https://github.com/jliing/Roamry/commits/gh-pages/) · [Verification log](../DEVELOPMENT_LOG.md). The previous planner release `9c0a236` remains available for rollback. Check the source link and test both layouts against the served version. Preserve the distinction between model forecasts, planning advice and official alerts.

## V0.2 · Deterministic day planner

[Planner](../preview/README.md#day-planner) · [Release history](https://github.com/jliing/Roamry/commits/gh-pages/) · [Evaluation](roamry/planner-evaluation.md)

The planner works with AI disabled. The static host has no persistent road graph. Check the live footer and [verification log](../DEVELOPMENT_LOG.md) for the published revision. Keep the last verified discovery artifact `4aadca6` for rollback. Next, verify a same-origin Valhalla relay with private regional infrastructure before enabling automatic travel-time sorting. Never use public services to synthesize a matrix. No model download or paid subscription is required.

## V0.2 · Place discovery

Published [4aadca6](https://github.com/jliing/Roamry/commit/4aadca64eac0283a12dea66027de7d26bac273bd) from [163430c](https://github.com/jliing/Roamry/tree/163430ca85b01e22c669aff3f791e7d9130a8ec5). The requested discovery release and browser verification are complete. No deployment approval is pending. Resume with the regional geocoder evaluation below before increasing search traffic.

[Current public site](https://jliing.github.io/Roamry/) · [Deployment history](https://github.com/jliing/Roamry/commits/gh-pages/) · [Source and browser checks](../DEVELOPMENT_LOG.md) · [Data coverage](roamry/discovery-sources.md). Use the corresponding source link on the live site to identify the running build. Keep the previous discovery release `76ba5a7` available for rollback.

## Previous release · Regional routing

[PR #12](https://github.com/jliing/Roamry/pull/12) merged as `ad7f74e`. GitHub Pages previously served [artifact f6ff32a](https://github.com/jliing/Roamry/commit/f6ff32a3ee26000832849d808b88fbabe4775c87) from [source 34eca07](https://github.com/jliing/Roamry/tree/34eca07ae8987e4918e40048cc7d587fc1b4dce5). Review the [availability table](roamry/routing-operations.md#availability-and-failure-behavior) before changing either routing endpoint.

## Previous release · Public theme

[PR #10](https://github.com/jliing/Roamry/pull/10) merged as `af203b3`. GitHub Pages previously served [artifact 57a4182](https://github.com/jliing/Roamry/commit/57a4182e3f63f661278a46acc5b3cd0ed3873283) from [source b0fab50](https://github.com/jliing/Roamry/tree/b0fab509922e87a2b4bbec86aac225a086ea34b5). Both entry points returned HTTP 200 with the matching source. Desktop and phone browser regressions passed. [Verification log](../DEVELOPMENT_LOG.md) · [Theme](design/THEME.md)

This update covers the public Pages app. The signed-in client and separate backup were left unchanged. Keep versioned assets available for cached pages.

## V0.2 · Previous Pages build

[PR #8](https://github.com/jliing/Roamry/pull/8) merged as `7ebcd4f` with five successful checks. [Pages release ba708a1](https://github.com/jliing/Roamry/commit/ba708a1ffafb7db4cf84a92739c055b7f83b2ebb) uses [source 42318a6](https://github.com/jliing/Roamry/tree/42318a61fbe74e8d643b89b0fa1cbed102d34c1f). Keep the [previous release](https://github.com/jliing/Roamry/commit/51ba58d203529af77cd98c207159b2c8deadc04e) available for rollback. The backup on a separate host still serves V0.1. Journal data stays on its original host.

The old FOSSGIS contact requirement no longer blocks user-initiated routing. The public preview uses [Transitous](https://transitous.org/api/) under its light-use, non-commercial conditions. An operator's Valhalla URL can be configured for road legs. See [service comparison](roamry/navigation-v02.md), [current test record](../DEVELOPMENT_LOG.md) and [release instructions](DEPLOY.md).

## Previous release · V0.1

GitHub Pages previously served [artifact 51ba58d](https://github.com/jliing/Roamry/commit/51ba58d203529af77cd98c207159b2c8deadc04e) from the root of `gh-pages`. Both hosts originally linked to [source e3de4ae](https://github.com/jliing/Roamry/tree/e3de4aef547317878c16df30051b9d3b1d4afa09). The backup has its own browser storage. Use the same host and browser to revisit your journal.

[PR #1](https://github.com/jliing/Roamry/pull/1) and [PR #2](https://github.com/jliing/Roamry/pull/2) established the anonymous map and opt-in geocoder. [PR #3](https://github.com/jliing/Roamry/pull/3) merged at `225a620` after browser checks on the public backup. Weather [#4](https://github.com/jliing/Roamry/pull/4), routing [#5](https://github.com/jliing/Roamry/pull/5) and nearby places [#6](https://github.com/jliing/Roamry/pull/6) merged into `develop` at `204723c`, `449aa9b` and `b7853fb` respectively. The release branch `main` remains unchanged.

## What caused the 404

The GitHub Pages project URL returned GitHub's “Site not found” response and the Pages API returned 404. There was no published Pages site. The integration received 403 attempting to configure Pages via the API. Pushing the dedicated artifact branch activated branch publishing. GitHub then reported the site built from `gh-pages` at `/`. Both entry points use project-relative assets and physical index files.

The old forwarded port 3000 and owner-only backup returned 401 to anonymous requests. That temporary public backup was retired in Phase 7. No trace identifies the URL of the original user-reported 404. Owner access blocked the previous public browser check and a separate HEAD investigation reached its usage limit. The available records do not establish the cause of the entire earlier idle period.

## V0.1 browser evidence

Fresh Chromium contexts at 1365 × 850 and 390 × 844 opened both hosts without signing in. Home and explore returned HTTP 200, including navigation from the path without a trailing slash. Checks covered live OpenFreeMap tiles, zoom, GeoNames search, real Open-Meteo conditions and six hourly forecasts, reduced motion, the effects switch, language and dark mode, and a test journal entry after reload. The mobile check used a touch viewport. GitHub Pages also returned all five nearby categories around Kuala Lumpur. Results are bounded by distance and count. Coverage varies with OpenStreetMap data.

- [Desktop](roamry/verification/desktop.png) and [mobile](roamry/verification/mobile.png) show the public map, weather and browser-local test entry.
- [Public saved route](roamry/verification/route-mobile.png) shows the no-WebGL2 fallback. The route also rendered on the vector map. The dated Valhalla estimate for driving from Kuala Lumpur to Petaling Jaya is 14.695 km and 24 min 7 sec, including toll roads.
- [Local live request](roamry/verification/local-valhalla.png) shows a separate browser calculation through a single-request test relay. Valhalla returned 426 shape points. The browser regression also checks provider failure and unavailable routes.

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL. Vector maps use [OpenFreeMap](https://openfreemap.org/) and [OpenMapTiles](https://openmaptiles.org/). City data © [GeoNames](https://www.geonames.org/), weather by [Open-Meteo](https://open-meteo.com/), both [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). [Routing service terms](https://www.fossgis.de/arbeitsgruppen/osm-server/nutzungsbedingungen/#english-version)

## Stopping point and next action

Phase 7 is the only active scope. The Sites backup is now owner-only. Preserve V0.7 on Pages. The local executor failed its startup handshake. Inspect [PR #23](https://github.com/jliing/Roamry/pull/23) for regression status before any merge. Do not deploy the server or run migrations on real data. [Audit and remaining gates](roamry/audit.md).

### Previous journal checkpoint

[V0.7 release 15cbac1](https://github.com/jliing/Roamry/commit/15cbac1355dd6c519c464d7d8d119bea8ba85de2) completed both public browser checks and PDF verification. This local journal phase is complete. No deployment approval is pending. The static host has no private account service. Do not treat its browser storage as account isolation.

The V0.7 journal keeps legacy keys readable, stores new records in IndexedDB and supports manual private transfers. [Verification log](../DEVELOPMENT_LOG.md) · [Access gates](roamry/journal-sync.md). Use the last weather release `b9ded31` for rollback. Preserve both stores. Next, test owner-only storage on an isolated, persistent deployment with two accounts before enabling any sync. Never send guest records to a collaborative trip by default.

### Previous weather checkpoint

Weather work concluded after [release b9ded31](https://github.com/jliing/Roamry/commit/b9ded31d93ff8f279a394c9ea76061d8855facf4) passed the public desktop and mobile browser checks. No deployment approval is pending. US alerts are opt-in. Next, evaluate an authorized regional warning source outside NWS coverage. Test expired, cancelled and out-of-region warnings before enabling it. Keep itinerary changes subject to confirmation and preserve the WMO link.

### Previous planner checkpoint

[Planner release 9c0a236](https://github.com/jliing/Roamry/commit/9c0a2367381b68fc8dd7700a25fa9daa8c6de000) completed the public browser checks on both layouts. This phase ends with the static site working, no pending approval and no persistent Valhalla matrix server on Pages. Resume with the operator relay in step 1. Keep the proximity fallback and manual route times available.

### Earlier environment notes

Discovery work resumed after delegated tasks hit their usage limits. The remaining tests and source review were completed in the main session without additional purchases. The next step before sustained address-search traffic is to configure a managed Photon endpoint or disable external geocoding. [Build settings](../preview/README.md#place-and-address-search). Avoid sending private addresses. Keep Overture and Wikivoyage ingestion disabled pending a licensed regional evaluation.

The Cloud workspace was interrupted after the local [Monaco run](roamry/regional-benchmark.md). The raw report and source survived, so the browser checks and release resumed without another import. The regional benchmark is complete. The public site can sort by proximity and request each road leg on demand. GitHub Pages has no persistent operator service for time matrices. Do not automate matrix queries against public providers.

1. Resume with a quota-controlled same-origin relay on operator infrastructure. Review access, retention and OSM licensing for the chosen region, then exercise graph replacement, out-of-region failures and rollback before enabling [the two operator paths](../preview/README.md#hotel-returns-and-travel-time-ordering). No paid service is required to replay the local checks.
2. Expand the supported opening-hours subset only after checking calendar exceptions and venue evidence. Improve cost coverage and trip-date forecasts. Preserve the distinction between listed prices and the user's allowance. Only a confirmed change to a dated suggestion may alter a day.
3. Follow [DEPLOY.md](DEPLOY.md) to create a new versioned build, check desktop and mobile before and after publication, and update the [release log](../DEVELOPMENT_LOG.md). Keep the map style and existing journal intact.
