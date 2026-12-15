# Roamry roadmap

Roamry is an open-source travel app built on [TREK](https://github.com/liketrek/TREK). Prioritize a public web MVP and carry forward the signed-in planner, journal, and offline workflows.

## Phase 7 · Security, licensing and baseline

[Audit](docs/roamry/audit.md) · [TREK security backport](https://github.com/jliing/Roamry/pull/23). Before any authenticated release, resolve React Leaflet and Mapbox licensing, review remaining moderate advisories, verify private-server permissions and rehearse migration and restore in staging. Confirm the exact corresponding source link. Keep the deployed V0.7 static build available. Show route distance and estimated time using the engine's default speed model.

## V0.7 · Private travel journal

- [Local journal](preview/README.md#private-journal--v07) with dated snapshots, stamps, photos, city and country counts, daily maps, private PDF printing and reviewed text sharing. Keep v1 data readable and support private cross-device backup transfer.
- Before offering optional sync, require a dedicated origin, owner-only server access and two-account tests for every object, attachment, export and deletion. [Account and privacy assessment](docs/roamry/journal-sync.md).

## 2026-12-14 · Weather and trip dates

- Added [destination forecasts and user-approved alternatives](preview/README.md#weather-and-itinerary-changes). Verify a regional warning authority’s terms, identity, timestamps and geographic scope before expanding in-app alerts beyond the NWS.

## 2026-12-14 · Deterministic day planner

- Implemented [dated itineraries](preview/README.md#day-planner) with source checks, meal and rest time, supported opening windows, editable visits, single-day regeneration and optional directed travel matrices. [OR-Tools and local model assessment](docs/roamry/planner-evaluation.md).
- Next, exercise a quota-controlled regional matrix relay and measure feasible visits across multiple days. Test date exceptions against venue records before expanding opening-hours support. Keep unverified dietary suitability and missing prices unknown.

## 2026-12-14 · Global discovery

- [Place discovery](docs/roamry/discovery-sources.md) now includes multilingual categories, address and named-place search, map and distance filtering, local favorites and source-aware details.
- Next, evaluate a managed regional Photon index for sustained demand. Compare source completeness against a licensed regional sample before importing additional datasets. Keep ambiguous records separate and preserve all credits.

## Regional routing · 2026-12-14

- Completed the [Monaco benchmark](docs/roamry/regional-benchmark.md), hotel returns, optional operator matrices, deterministic ordering and alternative selection. [Availability by deployment](docs/roamry/routing-operations.md#availability-and-failure-behavior).
- Next, validate a regional relay on existing operator infrastructure with a shared request budget, coordinate retention controls and a graph refresh and rollback test. Keep automated matrix workloads away from public instances.

## V0.2 · Public theme follow-up

- Use the shared [design tokens](docs/design/THEME.md) for both public pages. Keep [contrast and layout checks](docs/design/DESIGN_SYSTEM.md) in the release process for desktop, tablet and phone.
- Next, extend keyboard and screen reader coverage of route feedback and journal controls in all three languages.

## V0.2 · Released 2026-12-12

[Public browser verification](DEVELOPMENT_LOG.md) · [Remaining work](docs/HANDOFF.md#stopping-point-and-next-action)

- Real street routing uses one Transitous lookup per deliberate calculation. Edit and reorder the route before requesting each leg. Public transport is a separate point-to-point schedule query. Multi-stop Valhalla remains available on operator infrastructure. [Provider comparison and restrictions](docs/roamry/navigation-v02.md)
- Discover places in the map area or near a selected point and cross-check optional Wikipedia and Commons sources. Future work includes wider verified opening-hours coverage and search beyond the current area.
- Draft days from mapped places and preferences. Rank visits by geographic proximity and hand them off for real route checks. Optional local AI selects explanation wording. Match weather changes to the trip date and require confirmation. Keep actual prices unknown without evidence.
- Use [versioned releases](docs/DEPLOY.md) and [record browser evidence](DEVELOPMENT_LOG.md). The visual redesign stays deferred.

## 1. Foundation and anonymous map

- Audit the upstream baseline, preserve AGPL-3.0 and third-party notices, and establish `develop` with pull-request checks.
- Ship a responsive, light/dark guest map with opt-in location and a path from the sign-in screen. Localize the new surface in English, simplified Chinese, and Bahasa Melayu.
- Document service limits and deployment gates. Verify the built anonymous route and verify that authenticated routes retain their access controls.
- Review runtime branding and asset ownership before distributing Roamry builds. Keep upstream build and deployment identities scoped to upstream.

## 2. Public MVP

- First review step adds submit-only guest search via an operator-configured Nominatim service. Keep public enablement behind provider and release checks.
- Add provider-backed global place search, nearby discovery and categories for attractions, food, nightlife, shopping and outdoors. Preserve source IDs, attribution, conservative deduplication, provider switching, bounded cache and request budgets. Show popularity with the named evidence and a date window.
- Let guests select verified stops and request a computed route. Display distance, estimated travel time and mode per leg. Keep private trips, saved locations and journals behind the existing session and ownership checks.
- Add current conditions, hourly precipitation probability and forecast for a selected location. Label observation or model validity time and forecast time separately. Start with a static presentation and explicit unavailable states. Add motion that can be switched off and respects reduced-motion preferences.
- Establish production deployment with a real-data smoke test, rollback procedure, health checks, rate limits, attribution and a link to the exact deployed corresponding source. Verify desktop and phone layouts, keyboard controls, and PWA install.

## 3. Planning and journal

- Introduce a constraint-based day planner with time windows, budget, interests, lodging anchors and transport preferences. Use provider distances and durations. Label dwell times as suggestions and unknown opening hours as unknown. AI suggestions must reference validated place IDs and recalculated journey legs.
- Keep weather changes subject to explicit confirmation and preserve must-visit places.
- Extend the inherited journal and photo book with Roamry styling, daily maps, notes, stamp designs and private-by-default media. Verify export, deletion and locale coverage.
- Extend the travel-journal design and Malay translations throughout the signed-in app, then verify installable iOS/Android builds and PWA offline behavior.

## Release gates

Every stage requires CI for its changed surfaces and observable provider-failure behavior. Before public deployment, verify authorization and rate limits, ownership checks, data retention and provider terms. Review public endpoints, paid providers, license conflicts, major architecture changes and irreversible changes with the maintainer before proceeding. Track [GitHub pull requests](https://github.com/jliing/Roamry/pulls), [issues](https://github.com/jliing/Roamry/issues), and [change history](CHANGELOG.md).

## Durable guest preview

The [public MVP](https://jliing.github.io/Roamry/) and [explore page](https://jliing.github.io/Roamry/public/explore/) run on GitHub Pages. The non-commercial build packages an OpenFreeMap world map, a GeoNames city index, Open-Meteo current and hourly weather, and a browser-local journal. V0.7 is the public baseline. The former Sites backup is owner-only. [Evidence](docs/HANDOFF.md) · [Deploy and roll back](docs/DEPLOY.md)

- **Phase 4** The public build plots a dated Valhalla driving route with real geometry between Kuala Lumpur and Petaling Jaya. V0.2 adds a [live route form](preview/README.md#route-service) and keeps the dated route in a separate disclosure.
- **Phase 5** The nearby search reads OpenFreeMap POIs or an optional Overpass interpreter and links back to OpenStreetMap. Coverage depends on mapped features. Verify results in each new deployment and keep popularity claims gated on dated evidence.
- **Phase 6** Map-wide effects use real current conditions. The preference persists in the browser, honors reduced motion and uses lighter effects on touch devices.
- **Optional AI planning** First assemble feasible days from confirmed place IDs, opening hours, budgets, route matrices and valid-time forecasts. An existing host can run Ollama with Apache-2.0 Qwen3 4B to interpret preferences and summarize a verified plan. Benchmark memory and latency before enabling it. Keep validation and a deterministic fallback on the server. [Structured outputs](https://docs.ollama.com/capabilities/structured-outputs) · [Model](https://ollama.com/library/qwen3:4b) · [Time-window routing](https://developers.google.com/optimization/routing/vrptw)
