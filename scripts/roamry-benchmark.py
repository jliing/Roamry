"""Benchmark a local Valhalla import of Monaco. No HTTP, remote routes or app fixtures."""

import argparse
import hashlib
import itertools
import json
import math
from pathlib import Path
import resource
import statistics
import subprocess
import time

import valhalla

# Coordinate probes A, B, C and D. A is the fixed start and return point.
POINTS = [
    {"lat": lat, "lon": lon}
    for lat, lon in [
        (43.73104, 7.41988),
        (43.73941, 7.4268),
        (43.73393, 7.41652),
        (43.74846, 7.43822),
    ]
]
REPEATS = 20


def measure(call, args, output, name):
    sample = call(args)
    (output / f"{name}.json").write_text(json.dumps(sample))
    timings = []
    for _ in range(REPEATS):
        start = time.perf_counter_ns()
        call(args)
        timings.append((time.perf_counter_ns() - start) / 1e6)
    latency = {
        "median_ms": round(statistics.median(timings), 2),
        "p95_ms": round(sorted(timings)[math.ceil(0.95 * REPEATS) - 1], 2),
    }
    return sample, latency


def loop(matrix):
    rows = matrix["sources_to_targets"]
    count = len(POINTS)
    if matrix["units"] != "kilometers" or len(rows) != count:
        raise ValueError("Unexpected matrix")
    for i, row in enumerate(rows):
        if len(row) != count:
            raise ValueError("Incomplete row")
        for j, item in enumerate(row):
            seconds = item["time"]
            if (item["from_index"], item["to_index"]) != (i, j):
                raise ValueError("Unexpected cell indices")
            if not math.isfinite(seconds) or seconds < 0 or (i != j and not seconds):
                raise ValueError("Invalid duration")

    def cost(path):
        return sum(rows[i][j]["time"] for i, j in itertools.pairwise(path))

    candidates = ((0, *p, 0) for p in itertools.permutations(range(1, count)))
    best = min(candidates, key=lambda path: (cost(path), path))
    return best, cost(best), cost((*range(count), 0))


def benchmark(actor, output, mode):
    options = {"costing": mode, "units": "kilometers"}
    matrix, matrix_latency = measure(
        actor.matrix,
        dict(options, sources=POINTS, targets=POINTS, verbose=True),
        output,
        f"{mode}-matrix",
    )
    order, optimal, baseline = loop(matrix)
    route, latency = measure(
        actor.route,
        dict(options, locations=[POINTS[i] for i in order]),
        output,
        f"{mode}-loop",
    )
    trip = route["trip"]
    if trip["status"] or len(trip["legs"]) != len(order) - 1:
        raise ValueError("Route incomplete")
    for leg in trip["legs"]:
        if not leg["shape"] or not all(
            leg["summary"][key] > 0 for key in ("time", "length")
        ):
            raise ValueError("Missing geometry or metrics")
    pair = actor.route(dict(options, locations=POINTS[:2], alternates=2))
    (output / f"{mode}-pair.json").write_text(json.dumps(pair))
    return {
        "matrix": matrix_latency,
        "order": "".join("ABCD"[i] for i in order),
        "original_matrix_s": baseline,
        "ordered_matrix_s": optimal,
        "route": latency,
        "route_km": trip["summary"]["length"],
        "route_s": trip["summary"]["time"],
        "pair_alternatives": len(pair.get("alternates", [])),
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("extract", type=Path)
    parser.add_argument("output", type=Path, help="A new output directory")
    args = parser.parse_args()
    pbf = args.extract.resolve(strict=True)
    if pbf.stat().st_size > 5 * 1024 * 1024:
        parser.error("Use a Monaco extract under 5 MiB")
    out = args.output.resolve()
    out.mkdir()
    tiles = out / "tiles"
    tiles.mkdir()
    config = valhalla.get_config(tile_dir=tiles, tile_extract="")
    config_path = out / "valhalla.json"
    config_path.write_text(json.dumps(config))
    start = time.perf_counter()
    subprocess.run(
        ["valhalla_build_tiles", "-j", "2", "-c", config_path, pbf],
        check=True,
        cwd=out,
    )
    report = {
        "build_s": round(time.perf_counter() - start, 3),
        "build_peak_kib": resource.getrusage(resource.RUSAGE_CHILDREN).ru_maxrss,
        "valhalla": valhalla.__version__,
        "extract_bytes": pbf.stat().st_size,
        "extract_sha256": hashlib.sha256(pbf.read_bytes()).hexdigest(),
        "graph_bytes": sum(f.stat().st_size for f in tiles.rglob("*") if f.is_file()),
        "repeats": REPEATS,
    }
    actor = valhalla.Actor(config_path)
    for mode in ["auto", "pedestrian", "bicycle"]:
        report[mode] = benchmark(actor, out, mode)
    report["process_peak_kib"] = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss
    result = json.dumps(report, indent=2)
    (out / "metrics.json").write_text(result)
    print(result)


if __name__ == "__main__":
    main()
