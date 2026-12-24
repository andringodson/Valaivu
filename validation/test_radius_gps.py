import math, random
import radius_gps as rg


def arc_xml(lat0, lon0, r, turn_deg, n, noise, seed=1, extra=()):
    rng = random.Random(seed)
    pts = []
    for i in range(n):
        a = math.radians(-turn_deg / 2 + turn_deg * i / (n - 1))
        x, y = r * math.sin(a) + rng.gauss(0, noise), r - r * math.cos(a) + rng.gauss(0, noise)
        pts.append((lat0 + y / 110_574, lon0 + x / (111_320 * math.cos(math.radians(lat0)))))
    pts += list(extra)
    body = ''.join(f'<trkpt lat="{a:.7f}" lon="{b:.7f}"/>' for a, b in pts)
    return f'<gpx xmlns="http://www.topografix.com/GPX/1/0"><trk><trkseg>{body}</trkseg></trk></gpx>'.encode()


def bend(r, turn=90, conf='A'):
    return {'id': 'w1-n1', 'lat': 11.0, 'lon': 78.0, 'radius_m': r, 'length_m': round(math.radians(turn) * r), 'turn_deg': turn, 'conf': conf}


def test_recovers_radius_with_gps_noise():
    row = rg.measure(bend(100), lambda url: arc_xml(11.0, 78.0, 100, 90, 40, 3))
    assert row and abs(row['gps_radius_m'] - 100) < 10


def test_ignores_far_outliers():
    far = [(11.0 + 30 / 110_574, 78.0)] * 3  # three points 30 m off the arc
    row = rg.measure(bend(80), lambda url: arc_xml(11.0, 78.0, 80, 90, 40, 2, extra=far))
    assert row and abs(row['gps_radius_m'] - 80) < 8


def test_rejects_points_that_do_not_cover_the_turn():
    assert rg.measure(bend(100), lambda url: arc_xml(11.0, 78.0, 100, 30, 40, 1)) is None


def test_rejects_too_few_points():
    assert rg.measure(bend(100), lambda url: arc_xml(11.0, 78.0, 100, 90, 5, 1)) is None


def test_summary_by_band_and_grade():
    rows = [{'radius_m': 20, 'conf': 'A', 'error_pct': 10}, {'radius_m': 200, 'conf': 'C', 'error_pct': 40}]
    s = rg.summarise(rows)
    assert s['band']['12-29 m'] == {'n': 1, 'median_error_pct': 10, 'within_25pct': 1.0}
    assert s['confidence']['C']['within_25pct'] == 0.0 and s['confidence']['B']['n'] == 0
