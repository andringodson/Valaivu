from collections import Counter

import numpy as np

import bends
import speeds
from network import Way
from synthetic import arc

M = 1 / 111_320


def chain(xy, first_id=1, oneway=False, way_id=1):
    lonlat = [(77 + x * M, 11 + y * M) for x, y in xy]
    return [(Way(way_id, list(range(first_id, first_id + len(xy))), lonlat, "primary", "SH1", None, oneway), False)]


def test_a_plain_curve_becomes_one_record_with_speeds():
    [b] = bends.from_chain(chain(arc(50, 5)), Counter(), set())
    assert b["radius_m"] == 50 and b["v_safe"] == 37 and b["v_advisory"] == 35
    assert b["id"].startswith("w1-n") and b["extrapolated"] and b["conf"] == "A"


def test_a_right_angle_turn_at_a_junction_is_not_a_bend():
    xy = np.array([[0, 0], [100, 0], [105, 0], [105, 5], [105, 100]], float)
    arms = Counter({3: 4})  # node at (105, 0) is a crossroads
    assert bends.from_chain(chain(xy), arms, set()) == []


def test_a_curve_into_a_roundabout_is_not_a_bend():
    xy = arc(30, 5, tangent=20)
    assert bends.from_chain(chain(xy), Counter(), {len(xy)}) == []


def test_dual_carriageway_halves_give_one_bend():
    a = bends.from_chain(chain(arc(60, 5), oneway=True), Counter(), set(), chain_no=0)
    b = bends.from_chain(chain(arc(70, 5)[::-1] + [0, -10], 1000, True, 2), Counter(), set(), chain_no=1)
    kept = bends.drop_duplicates(a + b)
    assert len(kept) == 1 and kept[0]["radius_m"] < 65


def test_the_two_bends_of_a_one_way_s_bend_both_stay():
    xy = np.r_[arc(40, 5, tangent=60), arc(40, 5, tangent=60)[1:] * [1, -1] @ [[0, -1], [1, 0]] + [0, 0]]
    found = bends.from_chain(chain(xy, oneway=True), Counter(), set())
    assert len(bends.drop_duplicates(found)) == len(found)


def test_a_corner_drawn_with_one_node_is_a_kink_not_a_bend():
    xy = np.array([[0, 0], [30, 0], [60, 0], [86, 0], [90, 0], [91, 1], [94, 4], [110, 20], [130, 40]], float)
    assert bends.from_chain(chain(xy), Counter(), set()) == []


def test_a_line_that_doubles_back_is_not_a_bend():
    xy = np.array([[0, 0], [50, 0], [100, 0], [150, 0], [100, 3], [60, 20], [20, 40]], float)
    assert bends.from_chain(chain(xy), Counter(), set()) == []


def test_a_turn_spread_over_several_junction_nodes_is_not_a_bend():
    xy = np.array([[0, 0], [100, 0], [104, 1], [107, 3], [109, 6], [110, 10], [110, 100]], float)
    arms = Counter({3: 3, 4: 3, 5: 3, 6: 3})
    assert bends.from_chain(chain(xy), arms, set()) == []


def test_a_corner_turned_within_a_few_metres_over_two_nodes_is_not_a_bend():
    xy = np.array([[0, 0], [40, 0], [80, 0], [99, 0], [100, 1], [100, 3], [100, 40], [100, 80]], float)
    assert bends.from_chain(chain(xy), Counter(), set()) == []


def test_a_hairpin_drawn_with_a_sharp_tip_is_kept_at_the_floor_radius_and_graded_c():
    xy = np.array([[0, 0], [40, 0], [80, 0], [100, 0], [104, 2], [104, 6], [100, 8], [80, 8], [40, 8], [0, 8]],
                  float)
    [b] = bends.from_chain(chain(xy), Counter(), set())
    assert b["radius_m"] == bends.RADIUS_FLOOR_M and b["conf"] == "C" and b["turn_deg"] > 150


def test_a_one_way_carriageway_turning_back_on_itself_is_not_a_bend():
    xy = np.r_[arc(10, 3, turn_deg=180, tangent=100)]
    assert bends.from_chain(chain(xy, oneway=True), Counter(), set()) == []


def test_records_serialise_to_json():
    import json
    json.dumps(bends.from_chain(chain(arc(50, 5)), Counter(), set())[0] | {"_line": None, "_profile": None})


def test_a_one_way_way_drawn_against_the_chain_is_approached_in_its_own_direction():
    # In chain order: a tight bend, then 40 m later a wide one. The way itself runs the other way.
    tight = arc(20, 5, tangent=60)
    wide = arc(150, 5, tangent=20)[1:] @ [[0, 1], [-1, 0]]
    xy = np.r_[tight, tight[-1] + wide]
    drawn = [(77 + x * M, 11 + y * M) for x, y in xy[::-1]]
    one_way = Way(1, list(range(len(xy), 0, -1)), drawn, "primary", "SH1", None, True)
    found = bends.from_chain([(one_way, True)], Counter(), set())
    [wide_bend] = [b for b in found if b["radius_m"] > 100]
    assert wide_bend["v_approach"] == round(speeds.free_speed(True, None))  # nothing before it in driving order
