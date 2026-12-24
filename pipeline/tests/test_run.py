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
