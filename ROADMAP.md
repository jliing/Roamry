# Roamry roadmap

Roamry is an open-source travel app built on [TREK](https://github.com/liketrek/TREK). Prioritize a public web MVP and carry forward the signed-in planner, journal, and offline workflows.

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

## 3. Planning, disruption and journal

- Introduce a constraint-based day planner with time windows, budget, interests, lodging anchors and transport preferences. Use provider distances and durations. Label dwell times as suggestions and unknown opening hours as unknown. AI suggestions must reference validated place IDs and recalculated journey legs.
- Replan with user confirmation when forecast or transport data changes. Map fresh, applicable feeds independently to Normal, Moderate Delay, Heavy Delay, Disrupted or Closed. A missing, stale or unrelated feed yields Live Data Unavailable.
- Extend the inherited journal and photo book with Roamry styling, daily maps, notes, stamp designs and private-by-default media. Verify export, deletion and locale coverage.
- Extend the travel-journal design and Malay translations throughout the signed-in app, then verify installable iOS/Android builds and PWA offline behavior.

## Release gates

Every stage requires CI for its changed surfaces and observable provider-failure behavior. Before public deployment, verify authorization and rate limits, ownership checks, data retention and provider terms. Review public endpoints, paid providers, license conflicts, major architecture changes and irreversible changes with the maintainer before proceeding. Track [GitHub pull requests](https://github.com/jliing/Roamry/pulls), [issues](https://github.com/jliing/Roamry/issues), and [change history](CHANGELOG.md).

## Durable guest preview

The separate static preview packages the OpenFreeMap world map, a GeoNames city index, Open-Meteo current and hourly weather, and a local travel journal. It provides a private entry that does not rely on the development machine staying awake. See the [preview source and build](preview/README.md).

Next implementation task is to add a route-planning panel with two verified map stops. Use the existing Valhalla integration in TREK against an operator-approved endpoint. Preserve route geometry, engine distance and duration, and source identity. Label unavailable routing and live transport directly. Add an end-to-end test for a successful computed leg and for provider unavailability before adding an AI itinerary layer.
