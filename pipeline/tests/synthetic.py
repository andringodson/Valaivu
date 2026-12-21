"""Polylines with known geometry, in metres."""
import numpy as np


def arc(radius, spacing, noise=0.0, turn_deg=90, tangent=200, seed=0):
    """Straight, circular arc, straight; nodes at uneven spacing around `spacing`."""
    rng = np.random.default_rng(seed)
    turn = np.radians(turn_deg)
    arc_len = radius * turn
    total = 2 * tangent + arc_len
    s = np.cumsum(np.r_[0, spacing * rng.uniform(0.6, 1.4, int(total / spacing) * 2 + 3)])
    s = np.r_[s[s < total], total]
    a = np.clip((s - tangent) / radius, 0, turn)
    after = np.maximum(s - tangent - arc_len, 0)
    xy = np.c_[np.minimum(s, tangent) + radius * np.sin(a) + after * np.cos(turn),
               radius * (1 - np.cos(a)) + after * np.sin(turn)]
    return xy + rng.normal(0, noise, xy.shape)
