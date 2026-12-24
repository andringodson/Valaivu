"""Validation test 2: bend radius from public OpenStreetMap GPS traces, compared with the published radius.

python validation/radius_gps.py   (calls the OSM API about 1 request per 1.5 s; writes the radius_real key of validation.json)
"""
import json, math, random, statistics, time, urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'web/public/data'
BANDS = [(12, 30), (30, 60), (60, 120), (120, 361)]
PER_BAND, MAX_TRIES = 15, 80
SEED = 2027
API = 'https://api.openstreetmap.org/api/0.6/trackpoints?bbox={:.5f},{:.5f},{:.5f},{:.5f}&page=0'


def to_xy(lat, lon, lat0, lon0):
    return (lon - lon0) * 111_320 * math.cos(math.radians(lat0)), (lat - lat0) * 110_574


def fit_circle(pts):
    """Algebraic circle fit, refitted without points well off it (over 3x the median miss, and over 8 m). Returns (radius, rms, n, span) or None."""
    p = np.asarray(pts, float)
    for _ in range(6):
        if len(p) < 8:
            return None
        A = np.c_[p, np.ones(len(p))]
        D, E, F = np.linalg.lstsq(A, -(p ** 2).sum(1), rcond=None)[0]
        c = np.array([-D / 2, -E / 2])
        r2 = c @ c - F
        if r2 <= 0:
            return None
        r = math.sqrt(r2)
        res = np.abs(np.hypot(*(p - c).T) - r)
        keep = res <= max(8, 3 * np.median(res))
        if keep.all():
            break
        p = p[keep]
    span = np.ptp(np.unwrap(np.arctan2(*(p - c).T[::-1])))
    return r, float(np.sqrt((res[keep] ** 2).mean())), len(p), math.degrees(span)


def measure(bend, fetch):
    """Radius from GPS points within half the bend's length of its apex, or None when they do not cover the bend."""
    half = max(bend['length_m'] / 2, 30)
    d = (half + 40) / 110_000
    xml = fetch(API.format(bend['lon'] - d, bend['lat'] - d, bend['lon'] + d, bend['lat'] + d))
    pts = [to_xy(float(t.get('lat')), float(t.get('lon')), bend['lat'], bend['lon']) for t in ET.fromstring(xml).iter() if t.tag.endswith('trkpt')]
    pts = [p for p in pts if math.hypot(*p) <= half]
    fit = fit_circle(pts) if pts else None
    if not fit or fit[3] < 0.6 * bend['turn_deg']:  # the points must cover most of the turn
        return None
    return {'id': bend['id'], 'conf': bend['conf'], 'radius_m': bend['radius_m'], 'gps_radius_m': round(fit[0], 1),
            'gps_rms_m': round(fit[1], 1), 'gps_points': fit[2], 'error_pct': round(abs(bend['radius_m'] / fit[0] - 1) * 100, 1)}


def summarise(rows):
    out = {}
    for key, groups in (('band', {f'{a}-{b - 1} m': [r for r in rows if a <= r['radius_m'] < b] for a, b in BANDS}),
                        ('confidence', {g: [r for r in rows if r['conf'] == g] for g in 'ABC'})):
        out[key] = {k: {'n': len(v), 'median_error_pct': round(statistics.median(r['error_pct'] for r in v), 1) if v else None,
                        'within_25pct': round(sum(r['error_pct'] <= 25 for r in v) / len(v), 2) if v else None} for k, v in groups.items()}
    return out


def fetch_osm(url):
    time.sleep(1.5)  # OSM API usage policy: keep it light
    req = urllib.request.Request(url, headers={'User-Agent': 'valaivu-validation/1.0 (road safety research)'})
    return urllib.request.urlopen(req, timeout=60).read()


def run(bends, fetch=fetch_osm):
    rng = random.Random(SEED)
    rows, tried = [], {}
    for a, b in BANDS:
        pool = [x for x in bends if a <= x['radius_m'] < b]
        rng.shuffle(pool)
        found = n = 0
        for bend in pool[:MAX_TRIES]:
            n += 1
            row = measure(bend, fetch)
            if row:
                rows.append(row)
                found += 1
                if found == PER_BAND:
                    break
        tried[f'{a}-{b - 1} m'] = n
    return {'method': 'Bends drawn at random within radius bands (seed 2027). Public GPS trackpoints within half the bend length of the apex, '
                      'algebraic circle fit with points over 8 m off removed, kept when the points cover at least 60% of the turn. '
                      'Error is |published / GPS - 1|. GPS traces are recorded independently of the drawn road line, though some mappers drew roads from them.',
            'bends_tried': tried, 'bends_measured': len(rows), **summarise(rows),
            # Added after the first run was seen, so it is exploratory, not a pre-set test.
            'clean_fits': {'rule': 'GPS points fit their circle within 3 m RMS. Chosen after seeing the first results.',
                           'n': sum(r['gps_rms_m'] <= 3 for r in rows), **summarise([r for r in rows if r['gps_rms_m'] <= 3])},
            'bends': rows}


def main():
    bends = json.loads((DATA / 'bends.json').read_text(encoding='utf-8'))['bends']
    result = run(bends)
    path = DATA / 'validation.json'
    out = json.loads(path.read_text(encoding='utf-8')) if path.exists() else {}
    out['radius_real'] = result
    path.write_text(json.dumps(out, indent=1, ensure_ascii=False) + '\n', encoding='utf-8')
    print(json.dumps({k: v for k, v in result.items() if k != 'bends'}, indent=1))


if __name__ == '__main__':
    main()
