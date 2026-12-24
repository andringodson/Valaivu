"""Build web/public/data/bends.json and summary.json from an OpenStreetMap file.

Usage: python pipeline/run.py tn.osm.pbf OSM_TIMESTAMP
"""
import json
import sys
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import shapely

import bends
import extract
import network
import score
import terrain

OUT = Path(__file__).parents[1] / "web/public/data"
MAX_MISSING_GRADE = 0.5
FIELDS = ["id", "lat", "lon", "road", "cls", "district", "radius_m", "length_m", "turn_deg", "grade_pct",
          "v_safe", "v_advisory", "v_typical", "v_approach", "posted", "extrapolated", "conf", "score", "rank"]


def build(data):
    shapely.prepare(data.state)
    ways = [w for w in data.ways if shapely.contains_xy(data.state, *np.array(w.lonlat).T).any()]
    found = []
    for i, chain in enumerate(network.join(ways)):
        found += bends.from_chain(chain, data.arms, data.roundabouts, i)
    found = [b for b in found if shapely.contains_xy(data.state, b["lon"], b["lat"])]
    found = bends.drop_duplicates(found)

    names = list(data.districts)
    tree = shapely.STRtree(list(data.districts.values()))
    points = shapely.points([(b["lon"], b["lat"]) for b in found])
    district = dict(zip(*tree.query(points, predicate="within")))
    grades = terrain.grades([b["_profile"] for b in found])
    for i, b in enumerate(found):
        b["district"] = names[district[i]] if i in district else None
        b["grade_pct"] = grades[i]
        b["score"] = score.risk(b["_excess"], b["_slowdown"], b["grade_pct"])
        b["lat"], b["lon"] = round(b["lat"], 5), round(b["lon"], 5)
    found.sort(key=lambda b: (-b["score"], b["id"]))
    return [{k: b[k] for k in FIELDS[:-1]} | {"rank": r} for r, b in enumerate(found, 1)]


def summary(rows):
    def totals(group):
        return {"count": len(group),
                "by_conf": dict(sorted(Counter(b["conf"] for b in group).items())),
                "by_class": dict(sorted(Counter(b["cls"] for b in group).items())),
                "score_50_plus": sum(b["score"] >= 50 for b in group),
                "extrapolated": sum(b["extrapolated"] for b in group),
                "grade_known": sum(b["grade_pct"] is not None for b in group),
                "distinct_scores": len({b["score"] for b in group}),
                "largest_tie": max(Counter(b["score"] for b in group).values(), default=0)}

    districts = sorted({b["district"] for b in rows if b["district"]})
    return {"state": totals(rows),
            "districts": {d: totals([b for b in rows if b["district"] == d]) for d in districts}}


def check(rows):
    """Refuse to publish if the terrain step quietly produced mostly nulls."""
    missing = sum(b["grade_pct"] is None for b in rows)
    if missing > MAX_MISSING_GRADE * len(rows):
        sys.exit(f"{missing} of {len(rows)} bends have no grade; the terrain step is broken")


def main(pbf, osm_timestamp):
    rows = build(extract.read(pbf))
    check(rows)
    now = datetime.now(timezone.utc).isoformat(timespec="seconds")
    totals = summary(rows)
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "bends.json").write_text(json.dumps(
        {"generated_at": now, "osm_timestamp": osm_timestamp, "count": len(rows), "bends": rows},
        separators=(",", ":")))
    (OUT / "summary.json").write_text(json.dumps(
        {"generated_at": now, "osm_timestamp": osm_timestamp} | totals, indent=1))
    print(json.dumps(totals["state"]))


if __name__ == "__main__":
    main(*sys.argv[1:])
