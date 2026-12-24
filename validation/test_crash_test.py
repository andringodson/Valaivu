import random
import crash_test as ct

ct.REPS = 500


def grid_world(seed):
    """Bends on a 0.02 degree grid with random scores, and random road points among them."""
    rng = random.Random(seed)
    bends = [{'lat': 11 + i * .02, 'lon': 78 + j * .02, 'score': rng.uniform(0, 100)} for i in range(20) for j in range(20)]
    points = [{'lat': 11 + rng.uniform(0, .38), 'lon': 78 + rng.uniform(0, .38), 'cls': 'primary', 'district': 'D'} for _ in range(400)]
    return bends, points


def crash(lat, lon, r=300):
    return {'id': 'x', 'district': 'D', 'lat': str(lat), 'lon': str(lon), 'uncertainty_m': str(r), 'scored': 'yes'}


def test_crashes_on_the_worst_bends_pass():
    bends, points = grid_world(1)
    top = sorted(bends, key=lambda b: -b['score'])[:15]
    result = ct.run(bends, points, [crash(b['lat'], b['lon']) for b in top])
    assert result['pass'] and result['same_district']['p_value'] < .01
    assert result['statewide']['top_20_share'] > .8


def test_random_crashes_usually_fail():
    bends, points = grid_world(2)
    rng = random.Random(3)
    fails = sum(not ct.run(bends, points, [crash(11 + rng.uniform(0, .38), 78 + rng.uniform(0, .38)) for _ in range(15)])['pass']
                for _ in range(10))
    assert fails >= 8


def test_unscored_and_uncertain_crashes_are_left_out():
    bends, points = grid_world(4)
    rows = [crash(11.1, 78.1), dict(crash(11.1, 78.1, 2500)), dict(crash(11.1, 78.1), scored='no')]
    result = ct.run(bends, points, rows)
    assert result['crashes_listed'] == 3 and result['crashes_scored'] == 1


def test_best_finds_the_highest_score_within_the_radius_only():
    index = ct.Index([{'lat': 11, 'lon': 78, 'score': 10}, {'lat': 11.009, 'lon': 78, 'score': 90}])
    assert index.best(11, 78, 500) == 10   # the 90 is about 1 km away
    assert index.best(11, 78, 1500) == 90
    assert index.best(12, 79, 500) == 0


def test_percentile_counts_ties_half():
    assert ct.percentile(5, [1, 5, 5, 9]) == .5
