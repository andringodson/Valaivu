"""Turn joined roads into bend records, before slope and ranking."""
import numpy as np
import shapely

import geometry
import score
import speeds
import terrain
from network import M_PER_DEG

NEAR_ROUNDABOUT_M = 40
DUPLICATE_M = 40  # dual carriageway halves are closer than this
KINK_SHARE = 0.5  # a bend with more than this share of its turn within KINK_M is a drawn corner, not a curve
KINK_M = 10
HAIRPIN_DEG = 120  # a sharply drawn turn this large is a real hairpin with an unmeasurable tip
# IRC SP:48 builds hairpins to at least 14 m at the inner edge; tighter fits are drawing artefacts.
RADIUS_FLOOR_M = 12
TURNAROUND_DEG = 150  # a one-way carriageway turning this far is the link between the two halves
PROFILE_M = 200  # length of road around the apex used for its grade
APPROACH_LOOKBACK_M = 1000  # beyond this a driver is back at the free speed


def chain_line(chain):
    """Node ids, lon/lat and the (way, reversed) each node is credited to, in chain order."""
    nodes, lonlat, ways = [], [], []
    for way, reverse in chain:
        n, p = (way.nodes[::-1], way.lonlat[::-1]) if reverse else (way.nodes, way.lonlat)
        skip = 1 if nodes and nodes[-1] == n[0] else 0
        nodes += n[skip:]
        lonlat += p[skip:]
        ways += [(way, reverse)] * (len(n) - skip)
    return np.array(nodes), np.array(lonlat), ways


def to_metres(lonlat):
    lat0 = np.radians(lonlat[:, 1].mean())
    return (lonlat - lonlat.mean(0)) * [M_PER_DEG * np.cos(lat0), M_PER_DEG]


def vertex_turn_deg(xy):
    """Change of direction at each node, 0 at the ends."""
    d = np.diff(xy, axis=0)
    h = np.arctan2(d[:, 1], d[:, 0])
    return np.r_[0, np.degrees(np.abs((np.diff(h) + np.pi) % (2 * np.pi) - np.pi)), 0]


def _approach(found, i, oneway, reverse, free):
    """Worst direction: the faster of the arrivals from either end (only the driving direction on one-way roads)."""
    me = found[i]
    behind = [(b.radius, me.start_m - b.end_m) for b in found[:i] if me.start_m - b.end_m < APPROACH_LOOKBACK_M]
    ahead = [(b.radius, b.start_m - me.end_m) for b in found[i + 1:] if b.start_m - me.end_m < APPROACH_LOOKBACK_M]
    if oneway:
        return speeds.approach(ahead if reverse else behind, free)
    return max(speeds.approach(behind, free), speeds.approach(ahead, free))


def _profile(s, lonlat, apex_m):
    d = np.arange(max(apex_m - PROFILE_M / 2, 0), min(apex_m + PROFILE_M / 2, s[-1]), terrain.SAMPLE_M)
    return np.c_[np.interp(d, s, lonlat[:, 0]), np.interp(d, s, lonlat[:, 1])], d


def _densest_turn(s, turn):
    """Largest sum of node turns within any KINK_M stretch."""
    c = np.r_[0, np.cumsum(turn)]
    return (c[np.searchsorted(s, s + KINK_M, "right")] - c[np.arange(len(s))]).max()


def from_chain(chain, arms, roundabouts, chain_no=0):
    nodes, lonlat, ways = chain_line(chain)
    xy = to_metres(lonlat)
    found = geometry.find_bends(xy)
    s = geometry.along(xy)
    turn_at = vertex_turn_deg(xy)
    at_junction = np.array([arms[n] >= 3 for n in nodes])
    near_roundabout = s[np.isin(nodes, list(roundabouts))] if roundabouts else np.array([])
    out = []
    for i, b in enumerate(found):
        span = (s >= b.start_m) & (s <= b.end_m)
        first = b.nodes[0]
        way, reverse = ways[first]
        turn = abs(b.turn_deg)
        if way.oneway and turn >= TURNAROUND_DEG:
            continue
        sharp = _densest_turn(s[span], turn_at[span]) > KINK_SHARE * turn
        if sharp and turn < HAIRPIN_DEG:
            continue
        if turn_at[span & at_junction].sum() >= abs(b.turn_deg) / 2:
            continue
        if np.any((near_roundabout >= b.start_m - NEAR_ROUNDABOUT_M) & (near_roundabout <= b.end_m + NEAR_ROUNDABOUT_M)):
            continue
        radius = max(round(b.radius), RADIUS_FLOOR_M)
        floored = sharp or b.radius < RADIUS_FLOOR_M
        v_safe = speeds.safe(radius)
        exact_r = max(b.radius, RADIUS_FLOOR_M)
        v_approach = _approach(found, i, way.oneway, reverse, speeds.free_speed(way.oneway, way.posted))
        out.append({
            "id": f"w{way.id}-n{nodes[first]}",
            "lon": float(np.interp(b.apex_m, s, lonlat[:, 0])),
            "lat": float(np.interp(b.apex_m, s, lonlat[:, 1])),
            "road": way.road,
            "cls": way.cls,
            "radius_m": radius,
            "length_m": round(b.end_m - b.start_m),
            "turn_deg": round(abs(b.turn_deg)),
            "v_safe": v_safe,
            "v_advisory": speeds.advisory(radius),
            "v_typical": speeds.typical(radius),
            "v_approach": round(v_approach),
            "posted": way.posted,
            "extrapolated": speeds.extrapolated(radius),
            "conf": "C" if floored else score.confidence(len(b.nodes), b.max_gap_m, b.radius, b.rms_m),
            "_oneway": way.oneway,
            "_chain": chain_no,
            # unrounded parts of the score, so bends with the same rounded speeds still rank apart
            "_excess": speeds.v85(exact_r) - speeds.safe_exact(exact_r),
            "_slowdown": v_approach - speeds.safe_exact(exact_r),
            "_profile": _profile(s, lonlat, b.apex_m),
            "_line": shapely.LineString(lonlat[span]) if span.sum() >= 2 else shapely.Point(lonlat[b.nodes[0]]),
        })
    return out


def drop_duplicates(bends):
    """Keep the tighter of two one-way bends drawn side by side (dual carriageway halves)."""
    oneway = [b for b in bends if b["_oneway"]]
    tree = shapely.STRtree([b["_line"] for b in oneway])
    gone = set()
    deg = DUPLICATE_M / M_PER_DEG
    for i, b in enumerate(oneway):
        if i in gone:
            continue
        for j in tree.query(shapely.Point(b["lon"], b["lat"]).buffer(deg)):
            o = oneway[j]
            if o["_chain"] != b["_chain"] and j not in gone and o["_line"].distance(b["_line"]) < deg:
                gone.add(j if (o["radius_m"], o["id"]) > (b["radius_m"], b["id"]) else i)
                if i in gone:
                    break
    drop = {id(oneway[i]) for i in gone}
    return [b for b in bends if id(b) not in drop]
