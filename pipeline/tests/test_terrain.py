import numpy as np
import pytest

import terrain


def test_grade_of_a_steady_climb():
    d = np.arange(0, 201, 10.0)
    assert terrain.fit_grade(d, 100 + 0.06 * d + np.random.default_rng(0).normal(0, 1, d.size)) == pytest.approx(6, abs=0.3)


def test_grade_is_absolute():
    d = np.arange(0, 201, 10.0)
    assert terrain.fit_grade(d, 100 - 0.04 * d) == 4.0


def test_grade_is_null_when_the_surface_is_too_noisy():
    d = np.arange(0, 201, 10.0)
    assert terrain.fit_grade(d, 100 + np.random.default_rng(0).normal(0, 15, d.size)) is None


def test_grade_is_null_when_implausibly_steep_for_a_road():
    d = np.arange(0, 201, 10.0)
    assert terrain.fit_grade(d, 0.3 * d) is None


def test_grade_is_null_without_enough_ground_samples():
    d = np.arange(0, 201, 10.0)
    elev = 0.05 * d
    elev[:15] = np.nan
    assert terrain.fit_grade(d, elev) is None


def test_tile_names_follow_the_bucket_layout():
    assert terrain.tile_url(11, 77).endswith(
        "Copernicus_DSM_COG_10_N11_00_E077_00_DEM/Copernicus_DSM_COG_10_N11_00_E077_00_DEM.tif")


def test_grade_is_a_plain_float_so_sums_of_it_serialise():
    d = np.arange(0, 201, 10.0)
    assert type(terrain.fit_grade(d, 0.05 * d)) is float
