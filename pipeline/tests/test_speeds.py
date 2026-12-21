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
