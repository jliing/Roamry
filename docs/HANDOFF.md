# Roamry handoff · 2026-12-13

[Public home](https://jliing.github.io/Roamry/) · [Explore](https://jliing.github.io/Roamry/public/explore/) · [Backup](https://roamry-travel.surekite130.chatgpt.site/) · [Deploy and roll back](DEPLOY.md)

## V0.2 · Public theme

[PR #10](https://github.com/jliing/Roamry/pull/10) merged as `af203b3`. GitHub Pages serves [artifact 57a4182](https://github.com/jliing/Roamry/commit/57a4182e3f63f661278a46acc5b3cd0ed3873283) from [source b0fab50](https://github.com/jliing/Roamry/tree/b0fab509922e87a2b4bbec86aac225a086ea34b5). Both entry points returned HTTP 200 with the matching source. Desktop and phone browser regressions passed. [Verification log](../DEVELOPMENT_LOG.md) · [Theme](design/THEME.md) · [Rollback to ba708a1](DEPLOY.md#roll-back-github-pages)

This update covers the public Pages app. The signed-in client and separate backup were left unchanged. Keep versioned assets available for cached pages.

## V0.2 · Previous Pages build

[PR #8](https://github.com/jliing/Roamry/pull/8) merged as `7ebcd4f` with five successful checks. [Pages release ba708a1](https://github.com/jliing/Roamry/commit/ba708a1ffafb7db4cf84a92739c055b7f83b2ebb) uses [source 42318a6](https://github.com/jliing/Roamry/tree/42318a61fbe74e8d643b89b0fa1cbed102d34c1f). Keep the [previous release](https://github.com/jliing/Roamry/commit/51ba58d203529af77cd98c207159b2c8deadc04e) available for rollback. The backup on a separate host still serves V0.1. Journal data stays on its original host.

The old FOSSGIS contact requirement no longer blocks user-initiated routing. The public preview uses [Transitous](https://transitous.org/api/) under its light-use, non-commercial conditions. An operator's Valhalla URL can be configured for road legs. See [service comparison](roamry/navigation-v02.md), [current test record](../DEVELOPMENT_LOG.md) and [release instructions](DEPLOY.md).

## Previous release · V0.1

GitHub Pages previously served [artifact 51ba58d](https://github.com/jliing/Roamry/commit/51ba58d203529af77cd98c207159b2c8deadc04e) from the root of `gh-pages`. Both hosts originally linked to [source e3de4ae](https://github.com/jliing/Roamry/tree/e3de4aef547317878c16df30051b9d3b1d4afa09). The backup has its own browser storage. Use the same host and browser to revisit your journal.

[PR #1](https://github.com/jliing/Roamry/pull/1) and [PR #2](https://github.com/jliing/Roamry/pull/2) established the anonymous map and opt-in geocoder. [PR #3](https://github.com/jliing/Roamry/pull/3) merged at `225a620` after browser checks on the public backup. Weather [#4](https://github.com/jliing/Roamry/pull/4), routing [#5](https://github.com/jliing/Roamry/pull/5) and nearby places [#6](https://github.com/jliing/Roamry/pull/6) merged into `develop` at `204723c`, `449aa9b` and `b7853fb` respectively. The release branch `main` remains unchanged.

## What caused the 404

The GitHub Pages project URL returned GitHub's “Site not found” response and the Pages API returned 404. There was no published Pages site. The integration received 403 attempting to configure Pages via the API. Pushing the dedicated artifact branch activated branch publishing. GitHub then reported the site built from `gh-pages` at `/`. Both entry points use project-relative assets and physical index files.

The old forwarded port 3000 and owner-only backup returned 401 to anonymous requests. The backup now has public access. No trace identifies the URL of the original user-reported 404. Owner access blocked the previous public browser check and a separate HEAD investigation reached its usage limit. The available records do not establish the cause of the entire earlier idle period.

## V0.1 browser evidence

Fresh Chromium contexts at 1365 × 850 and 390 × 844 opened both hosts without signing in. Home and explore returned HTTP 200, including navigation from the path without a trailing slash. Checks covered live OpenFreeMap tiles, zoom, GeoNames search, real Open-Meteo conditions and six hourly forecasts, reduced motion, the effects switch, language and dark mode, and a test journal entry after reload. The mobile check used a touch viewport. GitHub Pages also returned all five nearby categories around Kuala Lumpur. Results are bounded by distance and count. Coverage varies with OpenStreetMap data.

- [Desktop](roamry/verification/desktop.png) and [mobile](roamry/verification/mobile.png) show the public map, weather and browser-local test entry.
- [Public saved route](roamry/verification/route-mobile.png) shows the no-WebGL2 fallback. The route also rendered on the vector map. The dated Valhalla estimate for driving from Kuala Lumpur to Petaling Jaya is 14.695 km and 24 min 7 sec, including toll roads.
- [Local live request](roamry/verification/local-valhalla.png) shows a separate browser calculation through a single-request test relay. Valhalla returned 426 shape points. The browser regression also checks provider failure and unavailable routes.

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL. Vector maps use [OpenFreeMap](https://openfreemap.org/) and [OpenMapTiles](https://openmaptiles.org/). City data © [GeoNames](https://www.geonames.org/), weather by [Open-Meteo](https://open-meteo.com/), both [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). [Routing service terms](https://www.fossgis.de/arbeitsgruppen/osm-server/nutzungsbedingungen/#english-version)

## Stopping point and next action

The theme release and browser verification are complete. No deployment action is pending. Resume accessibility work by testing keyboard navigation and screen reader announcements for route feedback and journal controls in English, Chinese and Malay.

V0.2 can route stops on demand and create editable drafts. Further automation of road-time ordering is constrained by public service capacity and the Transitous usage policy. Proximity ordering works locally. Do not use the public endpoint for unattended matrices or bulk planning. A compatible browser may classify interests with an already available local model. The day builder works without it.

1. Benchmark a regional self-hosted Valhalla graph or MOTIS instance on existing infrastructure. Check routable pairs, memory, travel times and limits before enabling travel-time matrices. Coordinate higher usage with Transitous first if its public service will remain involved.
2. Check verified opening hours, actual cost sources and trip-date forecasts before applying time or money constraints. The current budget setting affects the number and diversity of stops. Current conditions only inform advice.
3. Follow [DEPLOY.md](DEPLOY.md) to create a new versioned build, check desktop and mobile before and after publication, and update the [release log](../DEVELOPMENT_LOG.md). Keep the map style and existing journal intact.
