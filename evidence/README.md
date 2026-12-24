# Crash evidence for Test 3

This folder holds the crash list used by Test 3 of `docs/validation-protocol.md`. It was collected blind: whoever collected it never opened the pipeline, its outputs or the live site, and never computed a curve radius or a risk score.

| File | What it is |
|---|---|
| `crashes.csv` | One row per crash: 188 rows, of which 15 are scored |
| `search_log.tsv` | Every search query run, per outlet, with result counts |
| `facts.md` | Checked national and state figures, with their sources |

## What counts

Rule from the protocol: a crash counts only if the report **names a bend, curve or hairpin** and a **place that can be located on a trunk, primary or secondary road in Tamil Nadu**. Each row records the source, the date, deaths, coordinates and an uncertainty in metres. Rows less certain than 2 km are listed but not scored.

## Columns of `crashes.csv`

| Column | Meaning |
|---|---|
| `id` | C001 to C188, in the order rows were entered (grouped by ghat or area, not by date) |
| `date` | Publication date of the first source. The crash itself is usually the same day or the day before. |
| `place`, `road`, `district` | Taken from the report's own words |
| `lat`, `lon`, `uncertainty_m` | Blank when the place could not be located |
| `deaths`, `injuries` | As reported. Blank means the report does not state it. Where sources disagree, both figures are in `notes`. |
| `bend_wording` | A short verbatim quote from the first source naming the bend, curve or hairpin |
| `locating_method` | How the point was set and how the road class was checked |
| `source_url`, `second_source_url` | The second source is filled in only where one was found |
| `scored` | `yes` only if all three hold: uncertainty under 2000 m, the point is in Tamil Nadu, and the road is trunk, primary or secondary |
| `notes` | Conflicts between sources, and gaps |

## Method

### 1. Search

Five outlets were used. Each runs on Quintype, whose search API (`/api/v1/search`) is allowed by the site's robots.txt:

- Daily Thanthi (Tamil)
- Maalaimalar (Tamil)
- Hindu Tamil Thisai (Tamil)
- DT Next (English)
- The New Indian Express (English)

The search ran in two passes, 805 queries in all. Every query is in `search_log.tsv`.

- **Pass 1.** English and Tamil bend terms such as "hairpin bend accident", "negotiating a curve killed", கொண்டை ஊசி வளைவு விபத்து and வளைவில் கவிழ்ந்து. These were crossed with Tamil Nadu district names and with the names of the main ghats.
- **Pass 2.** Deeper paging (12 pages) on phrase terms.

Four articles came from other outlets by direct fetch: Deccan Chronicle (2), The Quint (1) and an older DT Next URL (1).

Several sites were skipped and not worked around:

| Site | Reason |
|---|---|
| The News Minute, Deccan Herald | robots.txt disallows the crawler |
| Vikatan | Blocks AI bots |
| inkl, ThePrint | Returned 403 |

### 2. Filter and read

A regex for bend words plus an accident word, applied within the same or a neighbouring sentence, gave 547 candidates from pass 1. Every one was read. All 67 English candidates new in pass 2 were read too. The 487 new Tamil candidates from pass 2 were **not** read (see Gaps).

Rows were dropped for any of these reasons:

- The crash was outside Tamil Nadu: Kerala, Karnataka, Puducherry or Karaikal.
- The bend was only described in general and was not where the crash happened.
- The vehicle was stuck, not crashed.
- The story was about road conditions with no crash.

Each crash appears once. Where several outlets reported the same crash, the best report is `source_url` and one more is `second_source_url`.

### 3. Locate

Points were set from the report's words only. No point was ever moved towards a bend that looked sharp on a map.

**Named place.** The village, junction, roundabout or landmark named in the report was geocoded with Nominatim at no more than 1 request per second. The result was kept only if it fell in the report's district and, where a nearby town was given, within 25 km of that town. Several first-pass geocodes failed this check and were dropped:

| Place | Wrong match |
|---|---|
| Thoppur | Thoppur in Madurai |
| Bargur | Bargur in Krishnagiri |
| Sembarai | Sembarai in Tiruchy |
| Vazhavanthi | Vazhavanthi in Namakkal |
| T. Kunnathur | Kunnathur in Namakkal |
| Kooduthurai | Kooduthurai in Namakkal |
| Gopalpatti | Gopalpatti in Pudukkottai |
| Palangarai | A road in Erode district |
| Udayaneri | Udayaneri in Manur, far from Panagudi |

The uncertainty depends on what the report names:

| Report names | Uncertainty |
|---|---|
| A roundabout, flyover or landmark | 800-1000 m |
| A bend at or near a named village | 1200-1500 m |
| "Near" a village, or a ghat with one named spot | 2000-3000 m |
| A town only | 3000-6000 m |

**Numbered hairpin (53 rows).** Dhimbam, Yercaud, Kolli, Yelagiri, Kalhatty and Valparai were handled this way:

- The point was interpolated along the OSRM driving route from the ghat's foot to its top, with hairpins assumed evenly spaced. The route length is given in each row.
- Uncertainty was set to 0.15 × route length + 300 m. This gives 3.1-10.9 km, so **none of these rows is scored**. The assumption of even spacing is not good enough to place a single hairpin within 2 km.
- Hairpin numbers were used only where the report gives one. No number was guessed.
- One OpenStreetMap label exists for these ghats: "17 / 36 Hair pin bend" on the Kalhatty road, about 1.5 km from Kalhatty. It suggests the Kalhatty hairpins are not evenly spaced, or are numbered from the other end. This is one more reason to leave those rows unscored.

**Road class.** Nominatim reverse geocoding gave the nearest OpenStreetMap road to each point. A row was scored if that road is trunk, primary or secondary, or if the report names a national or state highway (NH or SH) and the point is within its stated uncertainty. An Overpass check for "any trunk, primary or secondary road within the uncertainty radius" was planned. The Overpass endpoint was overloaded throughout and the check was not run. `locating_method` records the nearest-road class for every located row.

## Counts

| | Rows |
|---|---|
| Listed | 188 |
| Located (have coordinates) | 139 |
| **Scored** | **15** |
| With at least one death | 73 (164 deaths in all) |

Median uncertainty is 3,100 m over located rows and 1,000 m over scored rows.

### By district (all rows, with scored rows in brackets)

| District | Rows | | District | Rows |
|---|---|---|---|---|
| Erode | 41 (1) | | Tiruchirappalli | 4 |
| Nilgiris | 20 (4) | | Tenkasi | 3 (1) |
| Coimbatore | 16 (3) | | Thoothukudi | 3 |
| Dharmapuri | 12 | | Chennai | 3 (2) |
| Tirupathur | 11 | | Chengalpattu | 3 |
| Salem | 9 (1) | | Kancheepuram | 3 |
| Krishnagiri | 7 | | Villupuram | 3 |
| Tiruvallur | 7 | | Sivaganga | 3 |
| Dindigul | 6 | | Pudukkottai | 3 |
| Theni | 6 | | Kanniyakumari | 2 (2) |
| Namakkal | 4 | | Ariyalur | 2 (1) |

Districts with 2 rows each and none scored: Kallakurichi, Madurai, Virudhunagar and Tirunelveli. Districts with 1 row each and none scored: Vellore, Tiruvannamalai, Cuddalore, Nagapattinam, Mayiladuthurai, Tiruppur, Ranipet, Thanjavur and Tiruvarur. That makes 35 districts in all.

### By year (publication date)

| Year | 2016 | 2017 | 2018 | 2019 | 2020 | 2021 | 2022 | 2023 | 2024 | 2025 | 2026 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Rows | 1 | 1 | 5 | 3 | 2 | 5 | 50 | 65 | 19 | 18 | 19 |
| Scored | 0 | 0 | 1 | 1 | 0 | 0 | 3 | 7 | 0 | 3 | 0 |

## Gaps and biases

- **Too few scored rows.** Only 15 rows are scored. Test 3 on 15 crashes has little power, so read any result as a signal, not proof.
- **Ghats dominate and are not scored.** Erode (the Dhimbam ghat alone has 29 rows) and the Nilgiris are heavy. Hill-road crashes are reported with hairpin numbers far more often than plains crashes are reported with a named bend. Yet almost every ghat row is unscored, because a hairpin number cannot be placed within 2 km without an anchor. The scored set is therefore mostly plains towns plus the Kallar and Marappalam stretch of NH 181.
- **Heavy in 2022-2023.** 115 of 188 rows fall in those two years. This reflects the outlets' archives and their search index, not a real rise in crashes. Before 2021 there are only the English DT Next and NIE archives.
- **Source mix.** 133 of 188 first sources are Tamil (Daily Thanthi 83, Maalaimalar 38, Hindu Tamil 12). The rest are English: DT Next 37, NIE 15 and 3 others. Small crashes with no deaths, often lorries overturning on ghats, come almost only from the Tamil local pages.
- **Tamil candidates not read.** 487 Tamil candidates from pass 2 were not read. More qualifying crashes are almost certainly among them.
- **Reporting bias.** Crashes are reported where reporters are and where traffic stops, such as a blocked ghat road. Fatal crashes on plains highways often say only "near village X" without naming a bend, so they fail the rule and are missing.
- **Dates.** Dates are publication dates, not crash dates.
- **Casualty counts.** These are as first reported. Later deaths are recorded only where a follow-up was found, such as the Coonoor bus (9 dead) and Valparai (10 dead).
- **Uncertain geocodes.** Nominatim's coverage of Tamil Nadu villages is thin. 49 rows could not be located at all, and each says why in `locating_method`. A few geocodes rest on a single Nominatim match and may still be the wrong village of the same name: Manjakorai, Paloor and Sundaresapuram. Each passed the district check.
