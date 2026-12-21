"""Join OpenStreetMap ways into continuous roads."""
from collections import Counter, defaultdict
from dataclasses import dataclass
from itertools import combinations
from math import atan2, cos, degrees, hypot, radians

M_PER_DEG = 111_320
# Largest change of direction, in degrees, that still counts as going straight on at a junction.
STRAIGHT_ON = 45
# Two ways meeting at a sharper point than this are different roads, even with no third way there.
REVERSAL = 135
HEADING_M = 20


@dataclass(eq=False)
class Way:
    id: int
    nodes: list
    lonlat: list
    cls: str
    road: str | None
    posted: int | None
    oneway: bool


def _outward_heading(way, end):
    """Direction in degrees leaving the way's first (0) or last (1) node along the way."""
    points = way.lonlat[::-1] if end else way.lonlat
    lon0, lat0 = points[0]
    for lon, lat in points[1:]:
        dx, dy = (lon - lon0) * cos(radians(lat0)) * M_PER_DEG, (lat - lat0) * M_PER_DEG
        if hypot(dx, dy) >= HEADING_M:
            break
    return degrees(atan2(dy, dx))


def _deflection(a, b):
    """Turn in degrees when arriving by one way end and leaving by the other."""
    difference = abs(_outward_heading(*a) - _outward_heading(*b)) % 360
    return abs(180 - min(difference, 360 - difference))


def _pair_ends(ways):
    ends = defaultdict(list)
    passing = Counter()
    for way in ways:
        ends[way.nodes[0]].append((way, 0))
        ends[way.nodes[-1]].append((way, 1))
        passing.update(way.nodes[1:-1])
    partner = {}
    for node, arms in ends.items():
        junction = len(arms) != 2 or passing[node]
        options = []
        for a, b in combinations(arms, 2):
            if a[0].oneway and b[0].oneway and a[1] == b[1]:
                continue
            turn = _deflection(a, b)
            if turn < (REVERSAL if not junction else STRAIGHT_ON):
                options.append((a[0].road != b[0].road, turn, a, b))
        for *_, a, b in sorted(options, key=lambda o: o[:2]):
            if a not in partner and b not in partner:
                partner[a], partner[b] = b, a
    return partner


def join(ways):
    """Return chains: lists of (way, reversed) that follow one road from end to end."""
    ways = sorted(ways, key=lambda w: w.id)
    partner = _pair_ends(ways)
    used, chains = set(), []

    def follow(way, end):
        chain = []
        while (way, end) in partner:
            way, entry = partner[way, end]
            if way in used:
                break
            used.add(way)
            chain.append((way, entry == 1))
            end = 1 - entry
        return chain

    for way in ways:
        if way in used:
            continue
        used.add(way)
        after = follow(way, 1)
        before = [(w, not rev) for w, rev in reversed(follow(way, 0))]
        chains.append(before + [(way, False)] + after)
    return chains
