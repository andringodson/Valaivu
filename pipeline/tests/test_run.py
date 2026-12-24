import pytest

import run


def row(score, conf="A", grade=1.0, extrapolated=True, district="Salem"):
    return {"score": score, "conf": conf, "cls": "primary", "grade_pct": grade, "extrapolated": extrapolated,
            "district": district}


def test_summary_counts_extrapolated_known_grades_and_ties():
    s = run.summary([row(10), row(10, grade=None), row(20, extrapolated=False, district=None)])["state"]
    assert s["count"] == 3 and s["extrapolated"] == 2 and s["grade_known"] == 2
    assert s["distinct_scores"] == 2 and s["largest_tie"] == 2


def test_run_fails_when_most_grades_are_missing():
    with pytest.raises(SystemExit):
        run.check([row(1, grade=None), row(2, grade=None), row(3)])


def test_road_points_lie_on_the_roads_in_proportion_to_length():
    import shapely

    from extract import Extract
    from network import Way

    long_road = Way(1, [1, 2], [(77.0, 11.0), (77.2, 11.0)], "trunk", None, None, False)
    short_road = Way(2, [3, 4], [(77.0, 11.1), (77.05, 11.1)], "secondary", None, None, False)
    data = Extract(ways=[long_road, short_road], state=shapely.box(76, 10, 78, 12),
                   districts={"Salem": shapely.box(76, 10, 78, 11.05)})
    points = run.road_points(data, n=1000)
    assert points == run.road_points(data, n=1000)
    assert len(points) == 1000
    trunk = [p for p in points if p["cls"] == "trunk"]
    assert 750 < len(trunk) < 850 and all(p["lat"] == 11.0 and p["district"] == "Salem" for p in trunk)
    assert all(p["district"] is None for p in points if p["cls"] == "secondary")
