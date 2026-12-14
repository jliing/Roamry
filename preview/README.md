# Roamry standalone preview

The preview is an independent static entry in the Roamry source tree. It serves the same interactive guest UI on `/` and `/public/explore`, with three languages, light and dark maps, optional browser location, city search, current weather, six hourly forecasts and browser-local journal entries. Journal entries can be attached to a selected location and revisited on the map.

Build after installing the repository's locked npm dependencies. The data build needs `curl` and `unzip`.

```sh
node --test preview/*.test.mjs
node preview/build.mjs
```

The build copies the pinned BSD-3-Clause MapLibre and BSD-2-Clause Leaflet assets and licenses from the installed workspace. The standalone bundle ships the preview UI and its map engines. The footer links to the exact source commit and bundled notices. Build from a clean commit into a new empty output directory for a deployable artifact.

OpenFreeMap serves live vector tiles with map attribution. Browsers without WebGL2 use attributed standard OpenStreetMap raster tiles for interactive viewing. The build obtains the CC BY 4.0 GeoNames city archive from its official download and records the input checksum in the index. City queries run locally against that index. Weather requests send rounded selected coordinates to Open-Meteo, whose free endpoint is limited to non-commercial use. The forecast panel labels modelled current conditions separately from future hours. [OSM tile usage policy](https://operations.osmfoundation.org/policies/tiles/)

See the [deployment guide](../docs/DEPLOY.md) for the current hosted entry, GitHub Pages and Cloudflare Pages setup, and rollback. The full Nest and SQLite application requires a separate persistent host and review of its shipped licenses and assets. [Source audit](../docs/roamry/audit.md) · [Provider research](../docs/roamry/providers.md)

## Weather and itinerary changes

Choose the trip destination on the map, then build a dated plan. The weather card separates modelled current conditions from the next six hourly forecasts. One [Open-Meteo forecast](https://open-meteo.com/en/docs) request sends the point rounded to three decimal places. Results are cached for five minutes. Refresh manually after that. The view expires within 15 minutes, or sooner for an old current reading. No background requests run. Data © Open-Meteo, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The [free service](https://open-meteo.com/en/terms) is for non-commercial use and has quotas.

Each day displays the destination forecast on its local date, including low and high temperatures, the maximum hourly precipitation probability (including snow), and total snowfall. Open-Meteo can return up to 16 dates including today. Availability varies by variable and model. Days beyond the first week carry a caution. Missing dates stay unavailable. Never extrapolate a current reading or an adjacent day. Re-select the destination after browsing a different point.

Rain, snow or at least 60% peak precipitation probability suggest a museum. Clear conditions with a known probability below 40% suggest a park. Storms, fog and applicable NWS bulletins take priority. These thresholds are planning preferences. Check the venue for indoor access. **Preview a weather alternative** requests a nearby mapped place. A configured operator matrix checks the new sequence. **Confirm change** replaces a single optional visit. **Keep my plan** cancels. Other dates, required visits and the lodging anchor stay intact. Editing a day or changing the weather invalidates the preview. Recalculate affected legs before relying on times.

For potential US coverage, **Check US alerts** sends a four-decimal point to the [National Weather Service](https://www.weather.gov/documentation/services-web-api) on demand. Geographic bounds only decide when to offer the lookup. NWS provides the original English headlines and instructions. Bulletin times are UTC. An empty result cannot establish safety. Check the [WMO warning portal](https://severeweather.wmo.int/) and local authorities, particularly outside NWS coverage. No push alerts are provided.

Run the offline browser test with `ROAMRY_WEATHER_TEST_DIST=preview/dist node --test preview/tests/weather.browser.mjs`. All synthetic records remain inside the test.

## Place and address search

Choose the local city index or **Address or place**. Global search sends the submitted text to [Photon](https://github.com/komoot/photon#demo-server). Never send private addresses. The public demo is for very occasional searches. Set `ROAMRY_PHOTON_URL` to an operator's credential-free HTTPS or same-origin API path for sustained use, or set it to `off`. All build-time URLs are public. Search and provider failures stay separate from empty results.

See the [filters, evidence and attribution guide](../docs/roamry/discovery-sources.md). Select a result to see its details, then save to favorites on this device. The 250 m, 500 m and 1 km filters apply locally. Test a built directory using `ROAMRY_DISCOVERY_TEST_DIST=preview/dist node --test preview/tests/discovery.browser.mjs` with Playwright Chromium installed. The test intercepts all network requests.

## Nearby places

The standalone preview reads OpenFreeMap's OpenMapTiles POI layer on demand for the [discovery categories](./place-categories.mjs). A search uses up to nine zoom-14 tiles around a point rounded to three decimals. Both map engines support this search. Coverage depends on mapped features in the returned tiles, especially at high latitudes. Results link to their map coordinates. The search ranks up to 20 named places by straight-line distance within one kilometre. [OpenFreeMap](https://openfreemap.org/) · [OpenMapTiles schema](https://openmaptiles.org/schema/#poi)

Set `ROAMRY_OVERPASS_URL` at build time to a same-origin path such as `/api/overpass` or an HTTPS interpreter operated or approved by the deployer. The endpoint must accept an Overpass form POST and return Overpass JSON. Cross-origin interpreters must grant CORS to the preview origin. The endpoint is public configuration, so keep it free of credentials.

Configured Overpass deployments use that interpreter for nearby data. Provide a bounded, rate-limited interpreter or relay before enabling it. The query runs only when requested, sends coordinates rounded to three decimal places, and limits discovery to 1 km and 20 named results. Results link to the original OSM objects and credit the OpenStreetMap contributors under ODbL. [Overpass public instance policy](https://dev.overpass-api.de/overpass-doc/en/preface/commons.html) · [OpenStreetMap data license](https://www.openstreetmap.org/copyright)

Search the current viewport by checking **Use visible map area**. The preview chooses zoom 11–14 and requests at most nine tiles. For larger areas zoom in. Name filtering uses local aliases within the returned data. Selected places show opening hours if supplied, and optional Wikipedia and Wikimedia Commons checks use position, matching identifiers or names and per-file licence metadata.

## Day planner

Choose a destination on the map and expand **Plan my days**. Save accommodation and must-visit places to favorites first. Set the local start date, 1–7 days, party size, budget and currency, travel mode, pace and up to three interests. Companion and diet notes stay on the device. A dietary reminder at lunch cannot confirm that a restaurant meets a restriction. The budget is divided across people and days. Mapped charges retain their reported units and currencies. There is no guessed total or exchange rate.

Rebuild all days for new inputs. Regenerating one day uses the original trip settings and candidate pool, prefers unused alternatives and preserves the other days. Required visits that cannot fit remain listed. Manual reordering checks the revised sequence. Review the stops in the route planner and calculate every leg to return estimated times to that day. Changing the stop order or mode invalidates those leg estimates. Drafts last until reload.

The planner uses 09:00–21:00 destination-local hours, up to three visits per day, suggested visits of 90, 60 or 45 minutes by pace, a 45-minute lunch and 15 minutes of rest. It handles mapped 24/7, day ranges, split hours, explicit dates and closed days. Unsupported holiday rules, overnight ranges and missing data leave hours unknown. A match against mapped data is not confirmation from a venue. The static site orders visits by proximity. Without travel times it can reject impossible windows but cannot confirm arrival. With a [configured operator matrix](#hotel-returns-and-travel-time-ordering) planning sends at most one matrix request per nonempty day. Failure stops automatic matrix calls for the rest of that build.

[Solver and local model assessment](../docs/roamry/planner-evaluation.md). No model is required. An optional browser model may select reviewed explanation wording only. Run the isolated browser checks with `ROAMRY_PLANNER_TEST_DIST=preview/dist node --test preview/tests/planner.browser.mjs`.

## Route service

Pick an arbitrary map point, GPS fix, city or place, then set it as the start, a waypoint or destination. The public build uses [Transitous](https://transitous.org/api/) with MOTIS. Each explicit request sends coordinates and mode to that service. With up to five waypoints, calculate each road leg in order. The total appears only after all legs succeed. Road queries request up to two hours per leg and may be subject to tighter regional or provider limits. Public transport uses two endpoints and current service schedules where covered. Times on service details are UTC. Approximate distances on transit use the returned track when leg distances are missing. [Operating limits](../docs/roamry/navigation-v02.md)

The public static build can display a saved Valhalla result from Kuala Lumpur to Petaling Jaya. It identifies the date, travel mode, tolls and offline status. The saved route stays separate from on-demand queries. Its geometry and measurements come from the FOSSGIS Valhalla response of 2026-12-12, using GeoNames city centers 1735161 and 1735158. Refresh its date, toll notice, data and credits together when replacing the snapshot. [FOSSGIS service terms](https://www.fossgis.de/arbeitsgruppen/osm-server/nutzungsbedingungen/#english-version) · [OSM attribution](https://www.openstreetmap.org/copyright)

Override street routing with the build-time `ROAMRY_VALHALLA_ROUTE_URL` setting. Supply the **complete** route endpoint as a same-origin path such as `/api/roamry/route`, a path relative to the preview assets such as `./api/route`, or an operator-controlled HTTPS URL. Keep credentials in the relay. For a different origin, configure CORS for the preview origin and permit the `POST` preflight. The endpoint accepts Valhalla's native JSON request and returns the native `trip` response with one leg per stop pair, `polyline6` geometry and maneuvers. Only the coordinates of the chosen stops and the mode are submitted, on demand. Roamry displays the returned distance and estimated duration, and draws the returned geometry.

An operator can run [MIT-licensed Valhalla](https://github.com/valhalla/valhalla) with [regional OpenStreetMap extracts](https://download.geofabrik.de/) on existing infrastructure. The public FOSSGIS endpoint is permitted for light noncommercial use under its [service terms](https://www.fossgis.de/arbeitsgruppen/osm-server/nutzungsbedingungen/#english-version), including one request per second, source credit, a Fix the map link, and an operator contact. An operator would need to enforce that budget across visitors in a relay, with bounded requests and valid application identification. The preview caps response sizes and time, rejects the direct public FOSSGIS URL, and reports service failures without substituting a saved route.

For a browser test, build with `ROAMRY_VALHALLA_ROUTE_URL=./api/route` into a fresh directory. Run `ROAMRY_ROUTING_TEST_DIST=preview/dist node --test preview/tests/routing.browser.mjs` after installing Chromium for the existing Playwright dependency. The browser test uses an isolated local fixture and the built GeoNames index. A separate manual request to FOSSGIS Valhalla returned a real 14.695 km driving route and an estimated 24 minutes 7 seconds between the GeoNames city centers of Kuala Lumpur and Petaling Jaya. The app parser validated all 426 shape points in that response.

### Hotel returns and travel-time ordering

Choose a point as the hotel in **Plan my days** before building a draft. Review each day to transfer the selected base, visits and return leg to the route form. For an existing route, select a hotel on the map and use **Start and end at selected hotel**. A maximum of seven stops includes both hotel endpoints. Choose a route option to switch among returned two-point alternatives without another request.

The default build uses local proximity ordering. To enable travel-time sorting, operate a regional Valhalla instance behind a same-origin relay and set **both** sibling paths at build time. The relay must restrict request sizes, coordinates, modes, deadlines and rates, reject redirects, and keep stop coordinates out of logs. Never point the relay at a shared demo or Transitous. GitHub Pages cannot host this relay.

```sh
ROAMRY_VALHALLA_ROUTE_URL=/api/route ROAMRY_VALHALLA_MATRIX_URL=/api/sources_to_targets node preview/build.mjs /tmp/roamry-operator
ROAMRY_ROUTING_TEST_DIST=/tmp/roamry-operator node --test preview/tests/round-trip.browser.mjs preview/tests/routing.browser.mjs
```

Sorting by travel time explicitly submits coordinates and a road profile once to the operator. The app expects native verbose matrix rows with zero-based indices and time in seconds. Confirm the order before calculating the route. See [limits, service terms and unavailable features](../docs/roamry/routing-operations.md) and [real regional measurements](../docs/roamry/regional-benchmark.md).

## Private journal · V0.7

Choose a place or generate a plan. In **Travel journal**, enter a date and title. Add a note, visited city and country, travel stamp and up to four photos. Select **Attach selected place** or **Attach the generated itinerary** to save a destination or a snapshot of all days. The plan includes its starting point, stops, breaks, suggested stays and known estimates. Subsequent planner edits do not change a saved snapshot. Save a new entry to capture them. Counts use distinct recorded dates and user-entered city and country names. Planning a trip alone adds no visits.

Expand the saved itinerary to see the numbered stop map. It uses local coordinates without requesting map tiles. A matching route calculation can add separate road segments. Without geometry only stop markers appear. Travel times remain unknown where unavailable. **Show on map** deliberately reopens an attached place and can request tiles and weather for the area.

- **Preview shareable plan** shows only visit names, dates, travel mode and credit. Check every name for sensitive places. **Copy plan** writes the displayed text to your clipboard. No public URL is created.
- **Save itinerary as PDF** prints the private schedule including start and return stops. **Save journal as PDF** includes all entries, notes and saved photos. Choose Save as PDF in the system print dialog where supported. Keep both files private.
- **Export backup** downloads unencrypted JSON. Transfer it privately and choose **Restore backup** on another device. Restore validates the file and rejects conflicting IDs before writing. Identical records are skipped. Verify your restored photos and entries before removing originals. Favorites outside the journal remain separate.
- **Delete** removes one record and its saved media. **Delete all entries** requires confirmation and leaves unrelated site settings and favorites in place. Deletion does not remove outside copies, original photos or exported files.

New entries use IndexedDB. Old v1 records remain in local storage and appear alongside them without rewriting the source. Rollback hides newer records until V0.7 returns. If IndexedDB is blocked, only the old records can be read and exported. Limit the journal to 500 records and 32 MiB of serialized backup data. Browser quotas can be lower. JPEG, PNG and WebP inputs up to 12 MB each become JPEG copies up to 1440 pixels on the long edge. Keep original photos separately.

The journal is local to this browser profile and origin. Use a separate profile on shared devices. [Access control and optional sync assessment](../docs/roamry/journal-sync.md). After building, run the isolated regression with `ROAMRY_JOURNAL_TEST_DIST=preview/dist node --test preview/tests/journal.browser.mjs`.
