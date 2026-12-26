# Valaivu (வளைவு)

**Which bend should Tamil Nadu fix first?** Valaivu measures every bend on the state's trunk, primary and secondary roads from open map data, finds where vehicles arrive faster than the bend allows, and tells a highway engineer which bends to treat for a given budget.

**[Live site](https://valaivu.vercel.app)** · **[Intro](https://valaivu.vercel.app/start)** · **[Demo video, 1 min 51 s](https://github.com/andringodson/Valaivu/releases/download/demo/valaivu-demo.mp4)** · **[Pitch deck](docs/submission/pdf/deck.pdf)** · **[Idea document](docs/submission/pdf/idea.pdf)**

Team Error404 · Road Safety Hackathon 2027, IIT Madras

[![Watch the Valaivu demo video: a map of 10,708 bends in Tamil Nadu beside the 2024 curved-road crash figures](docs/submission/img/demo.jpg)](https://github.com/andringodson/Valaivu/releases/download/demo/valaivu-demo.mp4)

---

## 1. Theme and problem

**Theme:** Safer Speeds on Rural Roads and Highways.

Curved roads had 56,797 accidents and 20,703 deaths in India in 2024. Tamil Nadu had the most of any state: 9,333 accidents and 2,438 deaths ([MoRTH, *Road Accidents in India 2024*](https://data.opencity.in/dataset/33d29ab0-f9e8-4fc7-b404-c93c1ed8e1b8/resource/30af828c-3513-4c74-a919-8daa708f077d/download/road-accidents-in-india-2024.pdf), Table 3.5 and Annexure 22). On many bends people drive faster than the bend was designed for, and we found no public record of which bends carry an advisory speed or chevrons. Places are mainly found after deaths are counted: a national black spot needs 5 serious crashes or 10 deaths in three years. We found no public statewide list of bends ranked by how dangerous their shape is.

## 2. Solution overview

| Who | What they get |
|---|---|
| Highway engineers (TN Highways road safety wing, Special Task Force on Road Safety, NHAI project units) | A ranked, filterable list and map of 10,708 bends, the reasons for each rank, a confidence grade, and a **budget planner** that picks bends and treatments for an amount in rupees, priced at Tamil Nadu Schedule of Rates 2024-25, with CSV and print export |
| Riders | A phone page that works offline and gives a spoken warning (English or Tamil) before a ranked bend, with its advisory speed. No location leaves the phone |

It needs no login, no database and no paid service.

## 3. How it works

```
OpenStreetMap (Geofabrik)    Copernicus GLO-30
          |                         |
   pipeline/ in GitHub Actions, weekly
   join ways -> find bends -> fit radius -> slope -> three speeds -> score -> confidence
          |
   web/public/data/*.json  ->  web/ (Vite, React, Refine, MapLibre) on Vercel
```

1. **Bends** (`pipeline/`): ways are joined into continuous roads; headings are resampled and smoothed; a bend is a run of curvature turning at least 20°. Junction turns, roundabouts, digitising kinks and dual-carriageway turnarounds are removed. Radius is a circle fit on the original nodes, floored at 12 m (IRC SP:48 hairpin minimum) and capped at 360 m (wider bends need no slowing at 100 km/h).
2. **Three speeds** (constants in `config/model.json`):
   - **Safe:** IRC:73 clause 9.4, V² = 127 (e + f) R, with e = 7% and f = 0.15. The **advisory** speed is the largest multiple of 5 that fits, computed in integers.
   - **Typical:** V85 = 78.5 − 215.19/√R, fitted on Indian two-lane highways ([Tottadi and Mehar 2024](https://doi.org/10.3389/ffutr.2024.1260051)).
   - **Arrival:** a speed profile from the bends in the kilometre before, with acceleration of 0.85 m/s², capped by the legal or posted limit; the worse direction is used.
3. **Score** = 100 × (0.3 × excess/15 + 0.5 × slowdown/60 + 0.2 × grade/7), each part clipped to 0 to 1. The weights are a judgement, set before any crash was compared, and never tuned to crashes.
4. **Confidence:** A, B or C from node count, gaps and fit error. C bends need a site check before any work order.
5. **Budget planner** (`web/src/plan.ts`): chevrons spaced by radius, two warning signs, and rumble strips where arrival exceeds the advisory speed by 25 km/h. It picks the highest total score within budget (exact branch and bound, tested against brute force).
6. **Proof** (`proof/`): AnTT, the proof assistant from [anthropics/rattle](https://github.com/anthropics/rattle), checks that the advisory speed never exceeds the IRC:73 limit, is a multiple of 5, is the largest such, and never rises when the radius falls. CI also confirms that a false claim is rejected.

## 4. Setup and run

Everything runs in the cloud. The site is at [valaivu.vercel.app](https://valaivu.vercel.app), and the data, tests and proof run in GitHub Actions (`.github/workflows/`). To run locally:

```sh
# Web app (Node 22+)
cd web && npm ci && npm run dev          # http://localhost:5173
npm test && npm run typecheck            # unit tests
npx playwright install && npm run e2e    # browser tests

# Pipeline tests (Python 3.10+)
pip install -r pipeline/requirements.txt && pytest pipeline

# Validation tests
pip install numpy pytest && cd validation && pytest

# Proof comparison (Python only); the proof itself runs in the `proof` workflow
python proof/test_advisory.py
```

A full data rebuild: Actions, `data`, Run workflow. It downloads the Geofabrik southern zone extract and commits new data.

## 5. Data

| Source | Use | Licence |
|---|---|---|
| OpenStreetMap via Geofabrik, extract of 20 December 2026 | Roads, districts, speed limits | ODbL, © OpenStreetMap contributors |
| Copernicus DEM GLO-30 (AWS open data) | Slope | Copernicus licence, © DLR and Airbus |
| IRC:73-1980 | Safe speed formula | Indian Roads Congress |
| Tottadi and Mehar 2024 | Typical speed model | CC BY |
| TN Highways Schedule of Rates 2024-25 | Treatment costs (HW-W0074, HW-W0077, HW-W0089) | Government of Tamil Nadu |
| `evidence/crashes.csv` | Reported bend crashes, for validation only | Links to news reports |
| Kokoro-82M (English), svara-TTS v1 (Tamil) | Spoken warnings | Apache-2.0 |
| whisper-tamil-small (IIT Madras SPRING Lab) | Check of the Tamil warnings | Apache-2.0 |

## 6. Results

**Coverage:** 10,708 bends (A 2,263, B 4,579, C 3,866). 593 bends of 20 m or less, all in hill districts. Kolli Hills has 129 bends of 30 m or less, and the four plains districts of Thanjavur, Thiruvarur, Ramanathapuram and Virudhunagar together have 46. 56% of bends are outside the speed model's tested 98 to 672 m range and are labelled as extrapolated.

**Test 1, radius on artificial curves** (`validation.json`, `radius_synthetic`): with 1 m of node noise, which matches Tamil Nadu roads, the median error is mostly under 12% for 30 to 200 m. It fails below about 30 m (34% at 15 m) and with dense, noisy nodes.

**Test 2, radius against public GPS traces** (`radius_real`): 60 bends drawn at random across four radius bands. The median error was 20% for 30 to 59 m and 23% for 60 to 119 m, but 44% for hairpins and 128% for 120 to 360 m. An earlier run of the same test gave 20%, 28%, 44% and 139%; the file holds the later run. The worst cases came with loose GPS fits and with bends too shallow for phone GPS to measure. An exploratory summary of clean fits, chosen after seeing the results, is in the file. This test is weak, and we say so.

**Tamil warnings** ([`validation/tamil_voice.json`](validation/tamil_voice.json)): the warnings are spoken in everyday Tamil, in the voice model's warm ("happy") style. A Tamil speech recogniser that never saw the text heard the right speed in all 23 clips. We recorded several takes of most speeds and kept the clearest, so this shows the published clips are clear, not that the model always is. The recogniser heard the right speed in 13 of the 23 eSpeak NG clips first used. This is a machine check; a fluent speaker has not reviewed the clips yet.

**Test 3, do reported crash bends rank higher than chance? It did not pass.** The rules ([`docs/validation-protocol.md`](docs/validation-protocol.md)) were committed before any bend was ranked, and the crash list (`evidence/crashes.csv`, 188 crashes) was collected by someone who had not seen any ranking. Only 15 crashes could be placed within 2 km, because hairpin crashes are reported by hairpin number, which can't be placed on a map.

| Compared with 20,000 random road points | Median percentile | In top 20% | p |
|---|---|---|---|
| Anywhere in the state | 72.8 | 40% | 0.014 |
| **In the same district (pass rule)** | **25.0** | **20%** | **0.76** |

Crash sites score higher than random statewide, but that reflects where the sharp bends are (hill districts). Within a district, we have no evidence that the score predicts crashes. As the protocol said in advance, Valaivu is presented as a **screening tool for road geometry**, not a crash predictor. A real test needs iRAD crash coordinates.

**Where it fails:**
- Hairpins drawn with a sharp tip are reported at the 12 m floor.
- Hairpins in a series get low arrival speeds from their neighbours, so they rank lower than an isolated bend of the same radius. That is what the model says, and it may not match risk.
- The model doesn't know about junctions or villages before a bend, measured speeds, night, rain or traffic volume.
- Road banking is assumed to be 7% everywhere.
- A map line cannot show whether a sign is present, so Valaivu says "check this bend", never "sign missing".

## 7. Demo and pitch

- Demo video (1 min 51 s): [valaivu-demo.mp4](https://github.com/andringodson/Valaivu/releases/download/demo/valaivu-demo.mp4). Screen recordings of the site, narrated by the open Kokoro-82M voice. Rebuild it with `video/tts.py`, `video/record.mjs`, `video/cards.mjs` and `video/compose.py`; each file says how to run it.
- Pitch deck: [deck.pdf](docs/submission/pdf/deck.pdf)
- Idea submission: [`docs/submission/pdf/idea.pdf`](docs/submission/pdf/idea.pdf)

## 8. Team

Team Error404: Andrin Godson, Karthikeyan and Bhuvaneshwaran.

Built with help from AI coding agents: Claude Code with the caveman, ECC, ponytail, emilkowalski and brag skills. Every figure is sourced or measured; see `evidence/facts.md`.
