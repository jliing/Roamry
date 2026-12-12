# Roamry development log

## 2026-12-12 · V0.2 published and verified

[Home](https://jliing.github.io/Roamry/) · [Explore](https://jliing.github.io/Roamry/public/explore/) · [Source 42318a6](https://github.com/jliing/Roamry/tree/42318a61fbe74e8d643b89b0fa1cbed102d34c1f) · [Pages ba708a1](https://github.com/jliing/Roamry/commit/ba708a1ffafb7db4cf84a92739c055b7f83b2ebb) · [Deployment and rollback](docs/DEPLOY.md)

All five applicable checks passed on [PR #8](https://github.com/jliing/Roamry/pull/8). Both public paths returned HTTP 200 with the exact release's source footer in fresh Chromium contexts. Desktop used MapLibre at 1365 × 850. The phone check used touch emulation at 390 × 844 with WebGL disabled to test Leaflet. A separate isolated two-leg failure test confirmed that a 503 on the second leg does not fabricate a total. Retrying that leg and reversing the route cleared stale geometry.

| Published browser capture                                                                                                  | Observation                                                                                                               |
| -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| [Kuala Lumpur walk](docs/roamry/verification/v02/desktop-live-route.png)                                                   | Transitous returned 456 m, estimated 6 min 38 sec, with a road path to Peacock Sandwich Bar.                              |
| [Berlin U8](docs/roamry/verification/v02/mobile-transit.png)                                                               | Transitous returned 26 min with boarding and alighting stations. Approximately 3.619 km measured along the returned path. |
| [London place details](docs/roamry/verification/v02/mobile-place.png)                                                      | The map-area name filter found Trafalgar Square. The photo and description loaded. Opening hours were unavailable.        |
| [Desktop plan](docs/roamry/verification/v02/desktop-plan.png) · [Phone plan](docs/roamry/verification/v02/mobile-plan.png) | Built and edited a two-day draft. Tested weather, languages, theme and the browser-local journal across a reload.         |

Screenshot credits include [OpenStreetMap contributors, ODbL](https://www.openstreetmap.org/copyright), [OpenFreeMap](https://openfreemap.org/), [OpenMapTiles](https://openmaptiles.org/), [Transitous sources](https://transitous.org/sources/), [GeoNames](https://www.geonames.org/) and [Open-Meteo](https://open-meteo.com/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) for the latter two. The London capture includes an excerpt by [Wikipedia contributors](https://en.wikipedia.org/wiki/Trafalgar_Square) under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) and [Trafalgar Square, London 2 - Jun 2009.jpg](https://commons.wikimedia.org/wiki/File:Trafalgar_Square,_London_2_-_Jun_2009.jpg) by Diliff, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). These credits apply to the respective third-party material.

## V0.2 development and preflight

Development started at [27e21ec](https://github.com/jliing/Roamry/commit/27e21ec) while V0.1 was served by [Pages artifact 51ba58d](https://github.com/jliing/Roamry/commit/51ba58d). Changes target the public app in `preview/`. Keep the signed-in TREK services, map styling and transport status unchanged.

1. **Routing.** [Service comparison](docs/roamry/navigation-v02.md). Manual service checks obtained three direct travel modes in Kuala Lumpur and a Berlin itinerary including S9. Chromium calculated 456 m and 398 s on foot between the Kuala Lumpur city point and Peacock Sandwich Bar during verification. These observations are time-specific. The app always requests new routes on demand. Tested Valhalla configuration, path rendering and error recovery using an isolated browser fixture.
2. **Discovery.** Added eight categories plus a combined filter, map bounds and multilingual name matching. The initial area is a 1 km radius. Unverified names, absent fields or uncertain image licensing never generate facts. Validate the category filters and unmatched or ambiguous Wikimedia entries with the unit tests.
3. **Planner.** Use real nearby results, proximity ordering and adjustable preferences. Optional on-device classification takes interest text only. Current conditions inform suggestions. No model is required. No admission fees or availability are inferred. Edits invalidate previously linked routes.
4. **Release.** Desktop Chromium and a 390 px touch viewport tested both entry points, live tiles, GeoNames, Open-Meteo, real cafés, two-day plans, stop changes, browser storage, language and theme. The initial deletion check used an incomplete accessible name. It passed after targeting the full title and accepting the test entry's confirmation. Use the [release procedure](docs/DEPLOY.md) and record the public verification separately after deployment.

A pre-release check at Trafalgar Square found a valid Commons CC BY-SA link without its trailing slash. Accept both exact spellings of the same approved license and keep rejecting unrelated or restricted URLs.

The remaining production dependency is capacity for high traffic and long journeys. No new hosting account or paid API was used.
