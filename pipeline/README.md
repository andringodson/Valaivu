# Pipeline

Finds bends on Tamil Nadu's trunk, primary and secondary roads, estimates their radius and speeds, and ranks them. Output: `web/public/data/bends.json` and `summary.json` (see `docs/data-contract.md`), `road_points.json`, plus the `radius_synthetic` key of `validation.json`.

The full run happens in GitHub Actions (`.github/workflows/data.yml`, weekly and on demand). Locally, only the tests and small samples:

```
pip install -r pipeline/requirements.txt
pytest pipeline
cd pipeline && python validate_radius.py
```

## Method

1. **Extract** (`extract.py`). The Geofabrik southern-zone file is cut with `osmium tags-filter` and `osmium extract` to roads and administrative boundaries in a box round the state, then read with pyosmium. Ways tagged `highway=trunk|primary|secondary` are kept (no `_link`). Lower roads are read only to count how many arms meet at each node. Tamil Nadu is the `admin_level=4` boundary, districts are `admin_level=5`. A way is used if any node is inside the state, so roads keep their context across the border; a bend is kept only if its apex is inside.
2. **Join** (`network.py`). Ways are joined end to end where the road continues. Where exactly two way ends meet and nothing else, they join unless they meet at a point sharper than 135°. At a junction the pair that goes most nearly straight on (under 45°, same `ref` or `name` preferred) joins. One-way ways only join head to tail.
3. **Bends** (`geometry.py`). Headings are taken per segment at segment midpoints, resampled every 5 m and smoothed with a Gaussian of 8 m, widened by 12 m per metre of node noise measured on the same road (up to 32 m). A bend is a run of curvature above 1/500 m⁻¹ on one side, with gaps under 20 m merged, turning at least 20°. The radius is an algebraic circle fit to the original nodes of the middle 80% of the turn, so node spacing does not bias it.
4. **Filters** (`bends.py`). Dropped: bends whose turn is mostly at junction nodes (junction turns); bends within 40 m of a roundabout; bends with more than half their turn inside 10 m and under 120° (corners drawn with one or two nodes, digitising kinks); one-way bends turning 150° or more (the link between the two halves of a dual carriageway); of two one-way bends on different roads within 40 m of each other, the wider (the other half of a dual carriageway).
5. **Radius ceiling and floor.** Ceiling 360 m: there the safe speed reaches 100 km/h, the highest car limit off expressways, so wider bends cannot need slowing. Floor 12 m: IRC SP:48 builds hairpins to at least 14 m at the inner edge. A fit under 12 m, or a hairpin (120° or more) drawn with a sharp tip, is reported at 12 m and graded C, because the drawing cannot show its true radius.
6. **Speeds** (`speeds.py`, constants in `config/model.json`). `v_safe = floor(sqrt(127 (e+f) R))` and `v_advisory` in integer arithmetic as in the contract; `v_typical = a - b/sqrt(R)`. `v_approach`: the free speed is the V85 curve's limit for an infinite radius (78.5 km/h), capped at 70 km/h on two-way roads (MoRTH S.O. 1522(E), 2018, car limit off divided highways) and at the posted `maxspeed` when lower. Drivers leave each bend within the previous 1 km at its typical speed and accelerate at 0.85 m/s² (Lamm); the approach speed is the slowest of these, and of the two directions the faster (worst) one is reported. This is a simple speed-profile model, not measured speeds.
7. **Slope** (`terrain.py`). Copernicus GLO-30 heights are sampled every 10 m over 200 m of road around the apex and a straight line is fitted. GLO-30 is a surface model (trees, buildings, cuttings), so `grade_pct` is null when the slope's standard error exceeds 1.5% or the grade exceeds 15%. A tile that cannot be read stops the run, and the run fails if more than half the bends have no grade.
8. **Confidence** (`score.py`). A: at least 5 nodes in the fitted part, no gap over 20° of arc, circle RMS within 1 m. B: 4 nodes, 45°, 2.5 m. Otherwise C, which needs a site check.
9. **Score** (`score.py`, weights in one place). `100 × (0.3 × excess/15 + 0.5 × slowdown/60 + 0.2 × grade/7)`, each part clipped to 0..1. Excess is typical minus safe speed; slowdown is approach minus safe speed; grade is in percent; an unknown grade adds nothing. Parts use unrounded speeds so bends with equal rounded speeds still separate. **The weights and scales are a judgement.** They were set before any crash data was compared and were not tuned against it; the pipeline never reads `evidence/`.

## Road points

`road_points.json` holds 20,000 points drawn uniformly by length along the same trunk, primary and secondary ways searched for bends, inside the state, with a fixed seed (1) so a run on the same OSM data gives the same points. Each is `{lat, lon, cls, district}` to 5 decimals. They are the random baseline for validation test 3 and carry no score.

## Results (run of 24 December 2026, OSM data of 20 December 2026)

- 10,708 bends: A 2,263, B 4,579, C 3,866; trunk 1,007, primary 3,234, secondary 6,467. `bends.json` is 3.3 MB, 0.5 MB gzipped, so no cut-off was needed.
- 6,008 (56%) have radii outside the speed model's 98 to 672 m range and are flagged `extrapolated`; `v_typical` there is an extrapolation of the published curve. `summary.json` reports this count.
- 10,529 have a grade. 4,777 distinct scores; the largest tie is 125 bends, all with scores under 1 (gentle bends that need almost no slowing).
- Bends of 20 m or less: 593, of which the top districts are Nilgiris 134, Namakkal 107, Dindigul 93, Theni 48, Coimbatore 46, Salem 40. Kolli Hills alone has 129 bends of 30 m or less; Thanjavur, Thiruvarur, Ramanathapuram and Virudhunagar together have 46.
- A look at 20 random bends found 17 plausible and 3 doubtful (coarse V shapes, all graded C).

## Validation test 1

`validate_radius.py` runs 90° arcs of 15 to 600 m with node spacing 5 to 60 m and noise 0 to 5 m, 30 trials each, and writes the median and 90th percentile error. Without noise the error is under 1% wherever the arc has enough nodes. With 1 m noise it is mostly under 12% for 30 to 200 m. It fails:
- below about 30 m with any noise (median error 34% at 15 m with 1 m noise);
- when nodes are dense and noisy (5 m spacing with 2 m noise: 79% at 200 m), because the arc breaks into fragments;
- at 5 m noise almost everywhere;
- 600 m arcs are not detected by design (above the 360 m ceiling and the 1/500 detection threshold);
- 15 and 30 m arcs with nodes 20 m or more apart are mostly not detected: they have fewer than three nodes.
Measured node noise on Tamil Nadu roads is about 0.5 to 1 m (median offset from neighbours), so the 1 m column is the relevant one.

## Known failures and assumptions

- Hairpins drawn with a sharp tip are reported at the 12 m floor; their true radius is unknown.
- Urban one-way roads (Chennai) are treated like divided highways, so their approach speed may be too high.
- A bend's approach speed ignores junctions and villages before it; a driver who just turned in is slower than modelled.
- Hairpins in a series get low approach speeds from their neighbours, so they rank below an isolated bend of the same radius. That is the model, but it may not match risk.
- Dual carriageway halves more than 40 m apart are both kept.
- Junction corners drawn with several nodes over more than 10 m can still appear.
- The grade comes from a surface model; on hairpins the 200 m profile is short in plan and the result is noisy.
- Superelevation is taken as 7% everywhere (`config/model.json`); actual roads vary.

## Credits

- Map data © OpenStreetMap contributors, available under the Open Database License (ODbL), via Geofabrik.
- Copernicus GLO-30 Digital Elevation Model, © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018, provided under COPERNICUS by the European Union and ESA; all rights reserved. Read from the public AWS bucket `copernicus-dem-30m`.
- Speed model: IRC:73-1980; Tottadi and Mehar 2024 (doi:10.3389/ffutr.2024.1260051).
