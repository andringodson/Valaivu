"""Validation test 1: radius on artificial curves.

Writes results under "radius_synthetic" in web/public/data/validation.json,
keeping every other key.
"""
import json
import sys
from pathlib import Path

import numpy as np

import geometry
from tests.synthetic import arc

OUT = Path(__file__).parents[1] / "web/public/data/validation.json"
RADII = [15, 30, 60, 100, 200, 350, 600]
SPACINGS = [5, 10, 20, 40, 60]
NOISES = [0, 1, 2, 5]
TRIALS = 30
TURN_DEG = 90


def run(trials=TRIALS):
    ceiling = geometry.RADIUS_CEILING_M
    geometry.RADIUS_CEILING_M = float("inf")  # measure the estimator itself, also above the output ceiling
    rows = []
    for radius in RADII:
        for spacing in SPACINGS:
            for noise in NOISES:
                errors = []
                for seed in range(trials):
                    found = geometry.find_bends(arc(radius, spacing, noise, TURN_DEG, seed=seed))
                    if found:
                        best = max(found, key=lambda b: abs(b.turn_deg))
                        errors.append(abs(best.radius / radius - 1) * 100)
                rows.append({
                    "radius_m": radius, "spacing_m": spacing, "noise_m": noise, "trials": trials,
                    "detected": len(errors),
                    "median_error_pct": round(float(np.median(errors)), 1) if errors else None,
                    "p90_error_pct": round(float(np.percentile(errors, 90)), 1) if errors else None,
                })
    return {
        "method": f"Arc of {TURN_DEG} degrees between 200 m straights; node spacing varies +-40% around the "
                  f"nominal value; Gaussian noise of the given standard deviation on each node. Error is "
                  f"|estimate / true - 1| for the bend with the largest turn. Undetected arcs are counted, "
                  f"not scored. The published data drops radii above {ceiling} m.",
        "results": rows,
    }


def merge(result, path=OUT):
    """Add our key to validation.json without touching the keys other tests write."""
    data = json.loads(path.read_text()) if path.exists() else {}
    data["radius_synthetic"] = result
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=1))


if __name__ == "__main__":
    result = run()
    merge(result)
    bad = [r for r in result["results"] if r["detected"] < r["trials"] or (r["median_error_pct"] or 0) > 10]
    print(f"{len(result['results'])} combinations, {len(bad)} with misses or median error above 10%", file=sys.stderr)
