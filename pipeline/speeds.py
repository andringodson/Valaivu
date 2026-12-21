"""Speeds on and before a bend. Constants come from config/model.json."""
import json
from math import isqrt
from pathlib import Path

MODEL = json.loads((Path(__file__).parents[1] / "config/model.json").read_text())
E_PLUS_F_PCT = MODEL["superelevation_pct"] + MODEL["side_friction_pct"]
STEP = MODEL["advisory_step_kmh"]


def advisory(radius_m):
    """Largest multiple of the step with 100 v^2 <= 127 (e + f) R, in integers."""
    return isqrt(127 * E_PLUS_F_PCT * radius_m // (100 * STEP * STEP)) * STEP
