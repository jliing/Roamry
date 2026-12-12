# Roamry handoff

## Previous pause

PRs [#1](https://github.com/jliing/Roamry/pull/1) and [#2](https://github.com/jliing/Roamry/pull/2) had merged to `develop`. Public browser validation of [PR #3](https://github.com/jliing/Roamry/pull/3) was pending because the deployed site was restricted to the owner. A separate task investigating a legacy HEAD response hit its usage limit.

## Preview recovery

The GitHub Pages URL returned 404 from GitHub Pages itself. The repository integration received 403 when it tried to enable Pages. The old 3000 forwarded URL and owner-only Sites URL returned 401 to anonymous requests. The previous reported 404 had no captured URL or trace.

The Sites deployment was made public. Fresh Chromium contexts verified HTTP 200 for both pages, live vector tiles and zoom, GeoNames city search, live Open-Meteo weather and an entry that survived reload at desktop and mobile widths. Follow the [deployment guide](DEPLOY.md) to update or roll back the preview. [Public MVP](https://roamry-travel.surekite130.chatgpt.site/)

## Resume

- Verify the compatible-map build on the live host in a browser without WebGL2 as well as desktop and mobile contexts with WebGL2. Check the footer SHA and CI for that exact PR head before merging.
- Continue Phase 4 with an operator-approved Valhalla endpoint, then ship the Phase 6 map effects and Phase 5 nearby places. [Roadmap](../ROADMAP.md)
