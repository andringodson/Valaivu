# Data contract

The pipeline writes these files. The web app only reads them.

## `web/public/data/bends.json`

`{ "generated_at": ISO-8601, "osm_timestamp": ISO-8601, "count": n, "bends": [...] }`

| Field | Type | Meaning |
|---|---|---|
| `id` | string | Stable: OSM way id and first node id of the bend, `w123-n456` |
| `lat`, `lon` | number | Bend apex, WGS84, 5 decimals |
| `road` | string or null | OSM `ref`, else `name` |
| `cls` | `trunk`, `primary` or `secondary` | OSM highway class |
| `district` | string or null | District name |
| `radius_m` | integer | Estimated radius |
| `length_m` | integer | Length of the curved part |
| `turn_deg` | integer | Total change of direction |
| `grade_pct` | number or null | Absolute slope through the bend |
| `v_safe` | integer | Safe speed in km/h, before rounding to an advisory value, floored |
| `v_advisory` | integer | Largest multiple of 5 with `100 v^2 <= 127 (e_pct + f_pct) R` |
| `v_typical` | integer | Modelled 85th percentile speed on the bend |
| `v_approach` | integer | Modelled speed arriving at the bend |
| `posted` | integer or null | OSM `maxspeed` |
| `extrapolated` | boolean | Radius is outside the speed model's 98 to 672 m range |
| `conf` | `A`, `B` or `C` | Geometry confidence. C needs a site check |
| `score` | number | Risk score, 0 to 100 |
| `rank` | integer | 1 is the highest score |

## `web/public/data/summary.json`

Totals for the state and per district, plus counts by confidence and road class.

## `web/public/data/validation.json`

Results of the tests in `docs/validation-protocol.md`, including failures.

Constants live in `config/model.json`. Never copy them into code.
