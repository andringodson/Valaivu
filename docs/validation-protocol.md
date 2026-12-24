# Validation protocol

Written before any bend was ranked. The commit date is the evidence. Later changes are listed at the end, with reasons.

## Test 1: radius on artificial curves

Arcs of known radius (15 to 600 m), with node spacing of 5 to 60 m and position noise of 0 to 5 m. Report median and 90th percentile error for each combination.

## Test 2: radius on real bends

About 50 bends, picked at random within radius bands, traced independently of the OpenStreetMap line. Report median absolute percentage error by confidence grade.

## Test 3: do reported crash bends rank higher than chance?

1. The crash list is collected from news and official reports by someone who has not seen any ranking.
2. A crash counts only if the report names a bend, curve or hairpin, and a place that can be located on a trunk, primary or secondary road in Tamil Nadu.
3. Each entry records its source, date, deaths, coordinates and location uncertainty in metres. Entries less certain than 2 km are listed but not scored.
4. The list is committed before it is compared with the scores.
5. Each crash is given the highest score within its uncertainty radius. The comparison is the same measure at 10,000 random points on the same road classes, using the same radii.
6. A second comparison draws the random points only from the same district, because hill districts have more bends.
7. Report the median percentile, the share landing in the top 20%, and a one-sided permutation p-value for each comparison.

**Pass:** p < 0.05 on the same-district comparison. If it fails, the product is described as a geometry screening tool and the result is published anyway.

## Known biases

News reports favour deadly crashes on famous ghat roads. Traffic volume is not controlled for. A pass shows agreement with reported crashes, not proof that treating a bend prevents them.

## Changes

1. **24 December 2026, test 2, before it was run.** The independent source is public GPS traces uploaded to OpenStreetMap, not satellite tracing. We found no imagery we could use and redistribute for this in the time we had. Bends are drawn at random within the radius bands 12 to 29, 30 to 59, 60 to 119 and 120 to 360 m, up to 15 measured per band, trying at most 80 per band. Phone GPS is off by several metres, so small radii will look worse than they are, and some roads were drawn from these traces, so the two sources are not fully independent.
2. **24 December 2026, test 2, after its first run.** Large errors came with loose GPS fits (points more than 7 m off their own circle, which suggests a second road or a junction in the box) and with bends whose middle stands only 2 to 5 m off the straight line, less than phone GPS error. An extra summary of fits within 3 m RMS was added. It was chosen after seeing the results, so it is exploratory. The headline result stays the unfiltered one.
