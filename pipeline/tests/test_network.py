from network import Way, join

M = 1 / 111_320  # one metre in degrees, close enough at the equator


def way(id, points, first_node, road="NH1", oneway=False, cls="trunk", last_node=None):
    nodes = [first_node] + [id * 100 + i for i in range(1, len(points) - 1)] + [last_node]
    return Way(id, nodes, [(x * M, y * M) for x, y in points], cls, road, None, oneway)


def ids(chains):
    return sorted([[w.id for w, _ in chain] for chain in chains])


def test_ways_join_where_the_road_continues():
    a = way(1, [(0, 0), (100, 0)], 1, last_node=2)
    b = way(2, [(100, 0), (200, 10)], 2, last_node=3)
    assert ids(join([a, b])) == [[1, 2]]


def test_a_way_drawn_backwards_is_reversed():
    a = way(1, [(0, 0), (100, 0)], 1, last_node=2)
    b = way(2, [(200, 10), (100, 0)], 3, last_node=2)
    assert [[(w.id, rev) for w, rev in c] for c in join([a, b])] == [[(1, False), (2, True)]]


def test_a_hairpin_split_between_two_ways_still_joins():
    a = way(1, [(0, 0), (100, 0)], 1, last_node=2)
    b = way(2, [(100, 0), (100, 20), (0, 20)], 2, last_node=3)
    assert ids(join([a, b])) == [[1, 2]]


def test_the_side_road_at_a_junction_is_left_out():
    a = way(1, [(0, 0), (100, 0)], 1, last_node=2)
    b = way(2, [(100, 0), (200, 0)], 2, last_node=3)
    side = way(3, [(100, 0), (100, 100)], 2, road="SH9", last_node=4)
    assert ids(join([a, side, b])) == [[1, 2], [3]]


def test_no_join_around_a_right_angle_at_a_junction():
    a = way(1, [(0, 0), (100, 0)], 1, last_node=2)
    b = way(2, [(100, 0), (100, 100)], 2, last_node=3)
    c = way(3, [(100, 0), (100, -100)], 2, road="SH9", last_node=4)
    assert [1, 2] not in ids(join([a, b, c]))


def test_a_way_ending_on_the_middle_of_another_does_not_join_it():
    main = Way(1, [1, 2, 3], [(0, 0), (100 * M, 0), (200 * M, 0)], "trunk", "NH1", None, False)
    side = way(2, [(100, 0), (150, 100)], 2, road="NH1", last_node=9)
    assert ids(join([main, side])) == [[1], [2]]


def test_opposing_one_way_roads_do_not_join():
    a = way(1, [(0, 0), (100, 0)], 1, oneway=True, last_node=2)
    b = way(2, [(200, 0), (100, 0)], 3, oneway=True, last_node=2)
    assert ids(join([a, b])) == [[1], [2]]


def test_a_closed_loop_becomes_one_chain():
    a = way(1, [(0, 0), (100, 0), (100, 100)], 1, last_node=2)
    b = way(2, [(100, 100), (0, 100), (0, 0)], 2, last_node=1)
    assert ids(join([a, b])) == [[1, 2]]


def test_two_ways_meeting_at_a_sharp_point_do_not_join():
    a = way(1, [(0, 0), (100, 0)], 1, last_node=2)
    b = way(2, [(100, 0), (0, 10)], 2, road="NH1", last_node=3)
    assert ids(join([a, b])) == [[1], [2]]
