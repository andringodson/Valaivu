"""Find bends in a road centre line and estimate their radius.

Input is a polyline in metres. Headings are taken per segment and placed at
segment midpoints, so curvature does not depend on node spacing. A Gaussian
smooth of the heading over SMOOTH_M metres suppresses digitising noise; a
circle is then fitted to the original nodes of the bend's central part.
"""
from dataclasses import dataclass

import numpy as np

STEP_M = 5
SMOOTH_M = 8
# Above 360 m the safe speed reaches 100 km/h, the highest car limit off expressways.
RADIUS_CEILING_M = 360
DETECT_CURVATURE = 1 / 500
MIN_TURN_DEG = 20
MERGE_GAP_M = 20
CORE = (0.1, 0.9)  # share of the turn whose nodes are used for the circle fit


@dataclass
class Bend:
    start_m: float
    end_m: float
    apex_m: float
    turn_deg: float
    radius: float
    rms_m: float
    nodes: np.ndarray  # indices of the nodes inside the fitted part
    max_gap_m: float


def along(xy):
    return np.r_[0, np.cumsum(np.hypot(*np.diff(xy, axis=0).T))]


def _fit_circle(points):
    """Algebraic circle fit (Kasa). Returns radius and RMS distance from the circle."""
    p = points - points.mean(0)
    a = np.c_[2 * p, np.ones(len(p))]
    cx, cy, c = np.linalg.lstsq(a, (p**2).sum(1), rcond=None)[0]
    radius = np.sqrt(max(c + cx * cx + cy * cy, 0))
    return radius, np.sqrt(np.mean((np.hypot(p[:, 0] - cx, p[:, 1] - cy) - radius) ** 2))


def find_bends(xy):
    keep = np.r_[True, np.any(np.diff(xy, axis=0) != 0, axis=1)]
    xy = xy[keep]
    if len(xy) < 3:
        return []
    s = along(xy)
    d = np.diff(xy, axis=0)
    mid = (s[1:] + s[:-1]) / 2
    grid = np.arange(0, s[-1] + STEP_M, STEP_M)
    n = int(3 * SMOOTH_M / STEP_M)
    kernel = np.exp(-0.5 * (np.arange(-n, n + 1) * STEP_M / SMOOTH_M) ** 2)
    heading = np.convolve(np.pad(np.interp(grid, mid, np.unwrap(np.arctan2(d[:, 1], d[:, 0]))), n, "edge"),
                          kernel / kernel.sum(), "valid")
    curvature = np.gradient(heading, STEP_M)
    side = np.where(abs(curvature) > DETECT_CURVATURE, np.sign(curvature), 0)

    runs = []
    for i in np.flatnonzero(side):
        if runs and runs[-1][2] == side[i] and (i - runs[-1][1]) * STEP_M <= MERGE_GAP_M:
            runs[-1][1] = i
        else:
            runs.append([i, i, side[i]])

    bends = []
    for a, b, _ in runs:
        turn = heading[b] - heading[a]
        if abs(np.degrees(turn)) < MIN_TURN_DEG:
            continue
        progress = np.maximum.accumulate((heading[a:b + 1] - heading[a]) / turn)
        lo, mid_m, hi = np.interp([CORE[0], 0.5, CORE[1]], progress, grid[a:b + 1])
        inside = np.flatnonzero((s >= lo) & (s <= hi))
        if len(inside) < 3:
            continue
        radius, rms = _fit_circle(xy[inside])
        if radius > RADIUS_CEILING_M:
            continue
        bends.append(Bend(grid[a], grid[b], mid_m, np.degrees(turn), radius, rms,
                          np.flatnonzero(keep)[inside], np.diff(s[inside]).max()))
    return bends
