"""Compare the definition proved in src/Lib.antt with integer code
and with the pipeline's own function. Run: python proof/test_advisory.py"""
import json
import sys
from math import isqrt
from pathlib import Path

ROOT = Path(__file__).parents[1]
sys.path.insert(0, str(ROOT / "pipeline"))
import speeds


def search(L, n):
    """Transcription of `pick` and `search`, with the recursion on n written as a loop."""
    while n > 0:
        if max(100 * (5 * n) * (5 * n) - L, 0) == 0:
            return 5 * n
        n -= 1
    return 0


def advisory(e, f, R):
    return search(127 * (e + f) * R, e + f + R)


if __name__ == "__main__":
    model = json.loads((ROOT / "config/model.json").read_text())
    e, f, step = (model[k] for k in ("superelevation_pct", "side_friction_pct", "advisory_step_kmh"))
    assert step == 5, "the proof is for steps of 5 km/h"
    for R in range(2001):
        direct = isqrt(127 * (e + f) * R // 100) // 5 * 5
        assert advisory(e, f, R) == direct == speeds.advisory(R), R
    print(f"Proved definition matches integer code and pipeline/speeds.py for R = 0 to 2000 m, e = {e}%, f = {f}%")
