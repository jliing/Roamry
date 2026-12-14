# Monaco road routing benchmark

Measured on 13 December 2026 using a local Valhalla 3.9.3 actor and the 12 December Monaco extract from [Geofabrik](https://download.geofabrik.de/europe/monaco.html). Data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL. No external routing or matrix endpoint was called. The four coordinate probes in [the script](../../scripts/roamry-benchmark.py) test a fixed base and three visits. A is a test coordinate, without a claim that it is a hotel.

The runner had two CPU cores of quota and 8 GiB of memory. The 708,578-byte PBF produced 1,125,472 bytes of tiles. Import took 5.811 s with 61,996 KiB peak RSS for the builder. The benchmark process peaked at 79,340 KiB. These are separate peaks. The input SHA-256 was `98d0c8f10eb87d8269d5366a615b08ae1c616eb8d60e05e76ef02cad03053de3`. This small extract excludes many possible detours outside the region. The results do not predict continental or global capacity.

Each mode used a directed 4 × 4 time matrix. Enumerating all six possible visit orders selected **A → D → B → C → A** in each case. The baseline was A → B → C → D → A. Matrix seconds are for ranking. The reported trip geometry, distance and duration come from the subsequent four-leg route request.

| Mode    | Matrix seconds before → after | Final distance | Route duration | Matrix median / p95 | Route median / p95 | Extra routes for A → B |
| ------- | ----------------------------: | -------------: | -------------: | ------------------: | -----------------: | ---------------------: |
| Driving |                    1112 → 916 |       9.649 km |      917.262 s |    21.51 / 37.34 ms |   21.29 / 38.04 ms |                      1 |
| Walking |                   7112 → 5180 |       7.277 km |     5176.194 s |    34.13 / 72.81 ms |  55.53 / 110.74 ms |                      0 |
| Cycling |                   2464 → 1960 |       9.222 km |     1961.991 s |    22.32 / 57.21 ms |   19.19 / 32.55 ms |                      0 |

Timings use one warm-up followed by 20 sequential calls per mode and operation, with nearest-rank p95. They exclude the browser and network. A separate two-point call requested up to two alternatives. The [Roamry compatibility check](../../preview/tests/regional-results.mjs) read the native outputs and independently confirmed the order, matrix total, four polylines, route metrics and alternate count for all three modes. Public transport was outside the local graph. See the [engine assessment](routing-operations.md) for data and operational constraints.

## Reproduce locally

Use an isolated Python 3.11+ environment with `pyvalhalla==3.9.3` and the corresponding `valhalla_build_tiles` executable on PATH. Download the regional PBF from Geofabrik separately, check its date and checksum, then run these commands from the repository root with a fresh output directory.

```sh
sha256sum monaco.osm.pbf
python3 scripts/roamry-benchmark.py monaco.osm.pbf /tmp/roamry-monaco-results
node preview/tests/regional-results.mjs /tmp/roamry-monaco-results
```

The Python script accepts extracts up to 5 MiB. Keep graph files and generated responses outside the repository. Results can change with OSM edits, configuration and hardware. Do not substitute public HTTP endpoints for the local actor.
