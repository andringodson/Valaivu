import score


def test_score_is_zero_when_nothing_is_wrong():
    assert score.risk(excess=0, slowdown=0, grade=0) == 0


def test_score_tops_out_at_100():
    assert score.risk(excess=99, slowdown=99, grade=30) == 100


def test_unknown_grade_adds_nothing():
    assert score.risk(excess=5, slowdown=20, grade=None) == score.risk(excess=5, slowdown=20, grade=0)


def test_each_part_raises_the_score():
    base = score.risk(excess=3, slowdown=10, grade=2)
    assert base < score.risk(excess=6, slowdown=10, grade=2)
    assert base < score.risk(excess=3, slowdown=20, grade=2)
    assert base < score.risk(excess=3, slowdown=10, grade=4)


def test_confidence_grades():
    assert score.confidence(nodes=8, max_gap_m=10, radius=60, rms_m=0.3) == "A"
    assert score.confidence(nodes=4, max_gap_m=30, radius=60, rms_m=1.0) == "B"
    assert score.confidence(nodes=3, max_gap_m=40, radius=30, rms_m=0.5) == "C"
    assert score.confidence(nodes=8, max_gap_m=10, radius=60, rms_m=4.0) == "C"


def test_score_is_a_plain_float_even_from_numpy_inputs():
    import numpy as np
    assert type(score.risk(np.float64(3), np.float64(10), None)) is float
