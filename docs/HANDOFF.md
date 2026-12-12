# Roamry handoff

## Previous pause

PRs [#1](https://github.com/jliing/Roamry/pull/1) and [#2](https://github.com/jliing/Roamry/pull/2) had merged to `develop`. Public browser validation of [PR #3](https://github.com/jliing/Roamry/pull/3) was pending because the deployed site was restricted to the owner. A separate task investigating a legacy HEAD response hit its usage limit.

## Preview recovery

The GitHub Pages URL returned 404 from GitHub Pages itself. The repository integration received 403 when it tried to enable Pages. The old 3000 forwarded URL and owner-only Sites URL returned 401 to anonymous requests. The previous reported 404 had no captured URL or trace.

The Sites deployment was made public. Fresh Chromium contexts verified HTTP 200 for both pages, live vector tiles and zoom, GeoNames city search, live Open-Meteo weather and an entry that survived reload at desktop and mobile widths. An interactive browser without WebGL2 loaded and zoomed the OpenStreetMap fallback. PR #3 merged into `develop` at `225a620` after these checks. Follow the [deployment guide](DEPLOY.md) to update or roll back the preview. [Public MVP](https://roamry-travel.surekite130.chatgpt.site/)

## Feature delivery

Weather effects follow the selected place and pause while a route is displayed. Chromium verified five categories using real Kuala Lumpur map data, plus the saved route on both map engines. The operator-configured route flow returned a real Valhalla estimate of 14.695 km and 24 min 7 sec through a local, single-request test relay. The browser regression separately covers unreachable routes and provider failures. Phase 8 is cancelled.

## Remaining work and resumption

- Live routing for arbitrary city pairs is paused at the hosting and provider boundary. The public site ships a dated, attributed result with a toll notice. The FOSSGIS public service requires a directly reachable operator email and caps requests at one per second. Configure a permitted rate-limited relay or existing self-hosted HTTPS endpoint with `ROAMRY_VALHALLA_ROUTE_URL`, run the [routing browser test](../preview/README.md#route-service), then verify the new build with a real request before releasing it.
- GitHub Pages activation requires a repository admin to enable branch publishing. The [public site](https://roamry-travel.surekite130.chatgpt.site/) uses independent hosting. See the [deployment settings and rollback guide](DEPLOY.md).
- Optional AI planning can use the existing Ollama adapter on an available machine after a real routing endpoint is configured. Check hardware capacity, model license, multilingual quality and validation of place IDs, hours and route durations. [Roadmap](../ROADMAP.md)
