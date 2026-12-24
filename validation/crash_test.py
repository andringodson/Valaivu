"""Validation test 3 in docs/validation-protocol.md: do reported crash bends score higher than chance?

python validation/crash_test.py   (reads web/public/data, evidence/crashes.csv; writes the crash_test key of validation.json)
"""
import csv, json, math, random, statistics
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'web/public/data'
MAX_UNCERTAINTY_M = 2000  # protocol, point 3
REPS = 10_000
SEED = 2027


def to_xy(lat, lon):
    # Equirectangular metres about Tamil Nadu's middle latitude: error well under 1% over 2 km.
    return lon * 111_320 * math.cos(math.radians(11)), lat * 110_574


class Index:
    """Highest bend score within r metres of a point, via a 2 km grid."""
    CELL = 2000

    def __init__(self, bends):
        self.cells = defaultdict(list)
        for b in bends:
            x, y = to_xy(b['lat'], b['lon'])
            self.cells[(int(x // self.CELL), int(y // self.CELL))].append((x, y, b['score']))

    def best(self, lat, lon, r):
        x, y = to_xy(lat, lon)
        cx, cy, k = int(x // self.CELL), int(y // self.CELL), int(r // self.CELL) + 1
        return max((s for i in range(cx - k, cx + k + 1) for j in range(cy - k, cy + k + 1)
                    for bx, by, s in self.cells.get((i, j), ()) if (bx - x) ** 2 + (by - y) ** 2 <= r * r), default=0.0)


def percentile(value, pool):
    """Mid-rank percentile of value in pool, 0 to 1, so ties count half."""
    below = sum(v < value for v in pool)
    return (below + 0.5 * sum(v == value for v in pool)) / len(pool)


def compare(crashes, pools, rng):
    """pools[i] holds the null values for crash i. Returns the summary and a one-sided permutation p-value."""
    pct = [percentile(c['value'], pool) for c, pool in zip(crashes, pools)]
    observed = statistics.mean(pct)
    hits = sum(statistics.mean(percentile(rng.choice(pool), pool) for pool in pools) >= observed for _ in range(REPS))
    return {'n': len(pct), 'median_percentile': round(statistics.median(pct) * 100, 1),
            'top_20_share': round(sum(p >= 0.8 for p in pct) / len(pct), 3),
            'mean_percentile': round(observed * 100, 1), 'p_value': round((hits + 1) / (REPS + 1), 4)}


def run(bends, points, crashes):
    rng = random.Random(SEED)
    index = Index(bends)
    scored = [c for c in crashes if c['scored'] == 'yes' and c['lat'] and float(c['uncertainty_m']) <= MAX_UNCERTAINTY_M]
    rows, statewide, district = [], [], []
    for c in scored:
        lat, lon, r = float(c['lat']), float(c['lon']), float(c['uncertainty_m'])
        rows.append({'id': c['id'], 'district': c['district'], 'uncertainty_m': r, 'value': index.best(lat, lon, r)})
        statewide.append([index.best(p['lat'], p['lon'], r) for p in points])
        same = [p for p in points if p['district'] == c['district']]
        district.append([index.best(p['lat'], p['lon'], r) for p in same] or None)
    keep = [i for i, pool in enumerate(district) if pool]
    result = {
        'protocol': 'docs/validation-protocol.md, test 3',
        'crashes_listed': len(crashes), 'crashes_scored': len(rows),
        'random_points': len(points), 'permutations': REPS, 'seed': SEED,
        'statewide': compare(rows, statewide, rng) if rows else None,
        'same_district': compare([rows[i] for i in keep], [district[i] for i in keep], rng) if keep else None,
        'crashes': rows,
    }
    sd = result['same_district']
    result['pass'] = bool(sd and sd['p_value'] < 0.05)
    return result


def main():
    bends = json.loads((DATA / 'bends.json').read_text(encoding='utf-8'))['bends']
    points = json.loads((DATA / 'road_points.json').read_text(encoding='utf-8'))['points']
    crashes = list(csv.DictReader((ROOT / 'evidence/crashes.csv').open(encoding='utf-8')))
    result = run(bends, points, crashes)
    path = DATA / 'validation.json'
    out = json.loads(path.read_text(encoding='utf-8')) if path.exists() else {}
    out['crash_test'] = result  # other keys belong to other tests: merge, never overwrite
    path.write_text(json.dumps(out, indent=1, ensure_ascii=False) + '\n', encoding='utf-8')
    print(json.dumps({k: v for k, v in result.items() if k != 'crashes'}, indent=1))


if __name__ == '__main__':
    main()
