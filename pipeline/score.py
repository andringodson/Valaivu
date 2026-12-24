"""Risk score and geometry confidence.

The weights and scales are a judgement, not fitted to anything. They were set
before any comparison with crash locations and must not be tuned against them.
"""
from math import degrees

# Each part is scaled to 0..1 at the value given, then weighted.
WEIGHTS = {"excess": 0.3, "slowdown": 0.5, "grade": 0.2}
SCALE = {
    "excess": 15,  # km/h of typical speed above the safe speed; the V85 model peaks near 11
    "slowdown": 60,  # km/h drivers must shed; the free speed (78) less the safe speed of an 11 m hairpin
    "grade": 7,  # percent; IRC:52 exceptional limit on hill roads
}


def risk(excess, slowdown, grade):
    """0 to 100. An unknown grade adds nothing."""
    parts = {"excess": excess, "slowdown": slowdown, "grade": grade or 0}
    return round(float(100 * sum(WEIGHTS[k] * min(max(parts[k], 0) / SCALE[k], 1) for k in WEIGHTS)), 2)


def confidence(nodes, max_gap_m, radius, rms_m):
    """A: well drawn; B: usable; C: too few nodes or a poor circle, check on site."""
    gap_deg = degrees(max_gap_m / radius)
    if nodes >= 5 and gap_deg <= 20 and rms_m <= 1:
        return "A"
    if nodes >= 4 and gap_deg <= 45 and rms_m <= 2.5:
        return "B"
    return "C"
