# Roamry development log

## 2026-12-12 · V0.2 release candidate

Baseline [27e21ec](https://github.com/jliing/Roamry/commit/27e21ec) served by [Pages artifact 51ba58d](https://github.com/jliing/Roamry/commit/51ba58d). Changes target the public app in `preview/`. Keep the signed-in TREK services, map styling and transport status unchanged.

1. **Routing.** [Service comparison](docs/roamry/navigation-v02.md). Manual service checks obtained three direct travel modes in Kuala Lumpur and a Berlin itinerary including S9. Chromium calculated 456 m and 398 s on foot between the Kuala Lumpur city point and Peacock Sandwich Bar during verification. These observations are time-specific. The app always requests new routes on demand. Tested Valhalla configuration, path rendering and error recovery using an isolated browser fixture.
2. **Discovery.** Added eight categories plus a combined filter, map bounds and multilingual name matching. The initial area is a 1 km radius. Unverified names, absent fields or uncertain image licensing never generate facts. Validate the category filters and unmatched or ambiguous Wikimedia entries with the unit tests.
3. **Planner.** Use real nearby results, proximity ordering and adjustable preferences. Optional on-device classification takes interest text only. Current conditions inform suggestions. No model is required. No admission fees or availability are inferred. Edits invalidate previously linked routes.
4. **Release.** Desktop Chromium and a 390 px touch viewport tested both entry points, live tiles, GeoNames, Open-Meteo, real cafés, two-day plans, stop changes, browser storage, language and theme. The initial deletion check used an incomplete accessible name. It passed after targeting the full title and accepting the test entry's confirmation. Use the [release procedure](docs/DEPLOY.md) and record the public verification separately after deployment.

A pre-release check at Trafalgar Square found a valid Commons CC BY-SA link without its trailing slash. Accept both exact spellings of the same approved license and keep rejecting unrelated or restricted URLs.

The remaining production dependency is capacity for high traffic and long journeys. No new hosting account or paid API was used.
