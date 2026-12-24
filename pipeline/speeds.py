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


def safe_exact(radius_m):
    return (127 * E_PLUS_F_PCT * radius_m / 100) ** 0.5


def v85(radius_m):
    """Modelled 85th percentile speed on the bend, unrounded."""
    return V85["a"] - V85["b"] / radius_m**0.5


def typical(radius_m):
    return round(v85(radius_m))


def extrapolated(radius_m):
    return not V85["radius_min_m"] <= radius_m <= V85["radius_max_m"]


# Acceleration out of a curve, 0.85 m/s^2 (Lamm and Choueiri 1987), used by most speed-profile models.
ACCEL = 0.85
# Car limit on roads other than expressways and divided four-lane highways: MoRTH S.O. 1522(E), 2018.
UNDIVIDED_LIMIT = 70


def free_speed(oneway, posted):
    """Tangent speed: the V85 curve's limit for an infinite radius, capped by the legal or posted limit.

    One-way ways are taken as halves of a divided road, where the 100 km/h limit is above the model's cap.
    """
    return min(V85["a"], posted or V85["a"], V85["a"] if oneway else UNDIVIDED_LIMIT)


def approach(preceding, free=V85["a"]):
    """Unrounded speed on arrival, given (radius_m, metres since that bend ended) for the bends before it.

    Drivers leave each earlier bend at its typical speed and accelerate towards the free speed.
    """
    speed = free
    for radius_m, distance_m in preceding:
        speed = min(speed, 3.6 * ((v85(radius_m) / 3.6) ** 2 + 2 * ACCEL * distance_m) ** 0.5)
    return speed
