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


def test_approach_after_a_long_straight_is_the_free_speed():
    assert round(speeds.approach([(20, 5000)])) == round(MODEL["v85_curve"]["a"])


def test_approach_is_limited_by_a_sharp_bend_just_before():
    assert speeds.approach([(20, 50)]) < 50 < speeds.approach([(20, 300)])


def test_approach_uses_the_slowest_preceding_feature():
    assert speeds.approach([(20, 100), (300, 10)]) == speeds.approach([(20, 100)])


def test_approach_with_nothing_before_it_is_the_free_speed():
    assert round(speeds.approach([])) == round(MODEL["v85_curve"]["a"])


def test_free_speed_is_the_legal_limit_on_undivided_roads():
    assert speeds.free_speed(oneway=False, posted=None) == 70
    assert speeds.free_speed(oneway=True, posted=None) == MODEL["v85_curve"]["a"]


def test_free_speed_follows_a_lower_posted_limit():
    assert speeds.free_speed(oneway=False, posted=40) == 40
    assert speeds.free_speed(oneway=True, posted=120) == MODEL["v85_curve"]["a"]


def test_approach_never_exceeds_the_free_speed_given():
    assert speeds.approach([(20, 5000)], free=50) == 50


def test_approach_separates_bends_with_close_radii():
    assert speeds.approach([(40, 50)]) != speeds.approach([(41, 50)])
