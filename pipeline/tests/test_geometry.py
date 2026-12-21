import numpy as np
import pytest

from geometry import find_bends
from synthetic import arc


@pytest.mark.parametrize("radius", [15, 40, 100, 300])
def test_clean_circle_radius(radius):
    [bend] = find_bends(arc(radius, 5))
    assert bend.radius == pytest.approx(radius, rel=0.03)
    assert abs(bend.turn_deg) == pytest.approx(90, abs=8)


def test_noisy_circle_is_one_bend_close_to_the_radius():
    [bend] = find_bends(arc(60, 10, noise=0.5))
    assert bend.radius == pytest.approx(60, rel=0.15)


def test_straight_road_has_no_bends():
    xy = np.c_[np.arange(0, 2000, 15.0), np.zeros(134)]
    assert find_bends(xy + np.random.default_rng(1).normal(0, 0.5, xy.shape)) == []


def test_s_bend_gives_two_bends_turning_opposite_ways():
    first = arc(50, 5, tangent=100)
    second = arc(50, 5, tangent=100)[1:] * [1, -1]
    heading = np.radians(90)
    rotated = second @ np.array([[np.cos(heading), np.sin(heading)], [-np.sin(heading), np.cos(heading)]])
    bends = find_bends(np.r_[first, first[-1] + rotated])
    assert [np.sign(b.turn_deg) for b in bends] == [1, -1]
    assert all(b.radius == pytest.approx(50, rel=0.05) for b in bends)


def test_a_single_kink_is_not_a_bend():
    xy = np.array([[0, 0], [200, 0], [400, 60.0]])
    assert find_bends(xy) == []


def test_bends_wider_than_the_ceiling_are_ignored():
    assert find_bends(arc(800, 20, turn_deg=40)) == []


def test_large_radius_survives_heavy_noise_on_dense_nodes():
    found = find_bends(arc(200, 10, noise=2, seed=3))
    best = max(found, key=lambda b: abs(b.turn_deg))
    assert best.radius == pytest.approx(200, rel=0.3)
