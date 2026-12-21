"""Speeds on and before a bend. Constants come from config/model.json."""
import json
from math import isqrt
from pathlib import Path

MODEL = json.loads((Path(__file__).parents[1] / "config/model.json").read_text())
E_PLUS_F_PCT = MODEL["superelevation_pct"] + MODEL["side_friction_pct"]
STEP = MODEL["advisory_step_kmh"]
V85 = MODEL["v85_curve"]


def advisory(radius_m):
    """Largest multiple of the step with 100 v^2 <= 127 (e + f) R, in integers."""
    return isqrt(127 * E_PLUS_F_PCT * radius_m // (100 * STEP * STEP)) * STEP


def safe(radius_m):
    return isqrt(127 * E_PLUS_F_PCT * radius_m // 100)


def typical(radius_m):
    """Modelled 85th percentile speed on the bend."""
    return round(V85["a"] - V85["b"] / radius_m**0.5)


def extrapolated(radius_m):
    return not V85["radius_min_m"] <= radius_m <= V85["radius_max_m"]


# Acceleration out of a curve, 0.85 m/s^2 (Lamm and Choueiri 1987), used by most speed-profile models.
ACCEL = 0.85


def approach(preceding):
    """Speed on arrival, given (radius_m, metres since that bend ended) for the bends before it.

    Drivers leave each earlier bend at its typical speed and accelerate towards
    the free speed, which is the V85 curve's limit for an infinite radius.
    """
    speed = V85["a"]
    for radius_m, distance_m in preceding:
        speed = min(speed, 3.6 * ((typical(radius_m) / 3.6) ** 2 + 2 * ACCEL * distance_m) ** 0.5)
    return round(speed)
