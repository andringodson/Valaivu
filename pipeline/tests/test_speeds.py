import json
from pathlib import Path

import pytest

import speeds

MODEL = json.loads((Path(__file__).parents[2] / "config/model.json").read_text())


@pytest.mark.parametrize("v", range(10, 105, 5))
def test_advisory_changes_exactly_at_the_radius_that_allows_it(v):
    e_plus_f = MODEL["superelevation_pct"] + MODEL["side_friction_pct"]
    smallest = -(-100 * v * v // (127 * e_plus_f))
    assert speeds.advisory(smallest) == v
    assert speeds.advisory(smallest - 1) == v - 5


@pytest.mark.parametrize("radius, expected", [(14, 19), (100, 52), (229, 79), (230, 80)])
def test_safe_speed_is_floored(radius, expected):
    assert speeds.safe(radius) == expected


def test_typical_speed_follows_the_published_curve():
    assert speeds.typical(100) == 57
    assert speeds.typical(400) == 68


def test_extrapolated_only_outside_the_fitted_range():
    assert [speeds.extrapolated(r) for r in (97, 98, 672, 673)] == [True, False, False, True]
