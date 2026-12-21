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
