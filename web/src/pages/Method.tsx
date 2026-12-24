import { useQuery } from '@tanstack/react-query'
import model from '../../../config/model.json'
import { fetchData } from '../data'
import { RATES_URL } from '../plan'

type Json = string | number | boolean | null | Json[] | { [key: string]: Json }

/** validation.json is written by the pipeline; show all of it, passes and failures alike. */
function Value({ value }: { value: Json }) {
  if (value === null) return <span className="muted">none</span>
  if (typeof value === 'boolean') return <b>{value ? 'yes' : 'no'}</b>
  if (typeof value !== 'object') return <>{String(value)}</>
  const entries = Array.isArray(value) ? value.map((v, i) => [String(i + 1), v] as const) : Object.entries(value)
  return (
    <dl className="tree">
      {entries.map(([k, v]) => <div key={k}><dt>{k.replaceAll('_', ' ')}</dt><dd><Value value={v} /></dd></div>)}
    </dl>
  )
}

type Row = { n: number; median_error_pct: number }
type Side = { n: number; median_percentile: number; p_value: number }
type V = { radius_real?: { band: Record<string, Row> }; crash_test?: { crashes_listed: number; crashes_scored: number; statewide: Side; same_district: Side; pass?: boolean } }

/** The headline of each test in plain words, read from the same file as the full results below. */
function Summary({ v }: { v: V }) {
  const c = v.crash_test, r = v.radius_real
  return (
    <ul className="results">
      {c && <li data-result={c.same_district.p_value < 0.05 ? 'pass' : 'fail'}>
        <b>Crash test: {c.same_district.p_value < 0.05 ? 'passed' : 'not passed'}.</b> {c.crashes_scored} of {c.crashes_listed} reported bend crashes could be placed.
        Against random points statewide they rank at the {c.statewide.median_percentile}th percentile (p = {c.statewide.p_value}); within their own district,
        the rule set in advance, at the {c.same_district.median_percentile}th (p = {c.same_district.p_value}). Valaivu is a geometry screening tool until real crash data says otherwise.
      </li>}
      {r && <li><b>Radius against GPS traces:</b> median error {Object.entries(r.band).map(([k, b]) => `${b.median_error_pct}% for ${k}`).join(', ')}. Best from 30 to 119 m, weak for hairpins and wide bends.</li>}
      <li><b>Radius on artificial curves:</b> median error mostly under 12% from 30 to 200 m at real node noise; poor below 30 m with dense, noisy nodes.</li>
    </ul>
  )
}

export default function Method() {
  const { a, b, radius_min_m, radius_max_m } = model.v85_curve
  const validation = useQuery({ queryKey: ['validation'], queryFn: () => fetchData<Json>('validation.json'), staleTime: Infinity })
  return (
    <div className="page method">
      <header className="prose">
        <h1>How Valaivu ranks a bend, and where it can be wrong</h1>
        <p className="muted">
          Valaivu reads the shape of Tamil Nadu’s trunk, primary and secondary roads from open map data, works out how fast each bend can be taken safely
          and how fast traffic is likely to arrive, and ranks the gap. It is a screening tool: it says which bends to look at first.
        </p>
      </header>

      <section className="prose">
        <h2>1. Find the bends</h2>
        <p>Each road line from OpenStreetMap is split where it changes direction steadily. A circle is fitted to each curved stretch to estimate its radius.</p>
        <h2>2. Safe and advisory speed</h2>
        <p>
          The safe speed follows IRC:73, R = V² ÷ 127 (e + f), with e = {model.superelevation_pct}% superelevation and f = {model.side_friction_pct / 100} side friction.
          The advisory speed is the safe speed rounded down to a multiple of {model.advisory_step_kmh} km/h.
        </p>
        <h2>3. Typical speed and approach speed</h2>
        <p>
          The typical (85th percentile) speed on a bend is {a} − {b} ÷ √R km/h, from speeds measured on Indian two-lane highways with radii of {radius_min_m} to {radius_max_m} m
          (Tottadi and Mehar, 2024). Outside that range the result is an extrapolation, and the bend is labelled so. The approach speed is modelled from the bends and straights before it.
        </p>
        <h2>4. Score</h2>
        <p>
          The score, 0 to 100, adds three parts: how far the typical speed exceeds the safe speed, how much speed traffic must shed between the approach and the bend,
          and the slope through the bend. The weights are a judgement made before any crash data was compared, and were not tuned afterwards.
        </p>
        <h2>5. Slope</h2>
        <p>Slope is a straight-line fit along the road on the Copernicus 30 m surface model. Trees and cuttings distort it, so it is left blank when the fit is loose.</p>
      </section>

      <section className="prose">
        <h2>Limits</h2>
        <ul>
          <li>Map data cannot show whether a bend already has signs, markings or barriers. Valaivu says “check this bend”, never that a sign is missing.</li>
          <li>The score has no traffic volume and no crash history. A quiet bend can rank above a busy one.</li>
          <li>Radius depends on how carefully the road was drawn. Grade C bends need a site visit before any spending.</li>
          <li>The rider warning measures straight-line distance and cannot tell two nearby roads apart. It is an aid only.</li>
          <li>The crash effect in the budget planner is from US studies and is shown as a scenario, not a forecast.</li>
        </ul>
      </section>

      <section className="prose">
        <h2>Validation</h2>
        <p>
          The tests were written down before any bend was ranked: radius on artificial curves, radius on real bends measured against public GPS traces, and whether bends named in crash reports rank higher than chance.
          Every result is published, including failures.
        </p>
        {validation.isPending ? <p role="status">Loading results…</p>
          : validation.error ? <p role="alert">The validation results did not load. Try again later.</p>
          : validation.data == null ? <p className="notice">Validation results are not published yet. They appear here when the tests have run.</p>
          : <><Summary v={validation.data as V} /><details><summary>All results</summary><Value value={validation.data} /></details></>}
      </section>

      <section className="prose credits">
        <h2>Sources and credits</h2>
        <ul>
          <li>Road data © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>, available under the Open Database Licence (ODbL).</li>
          <li>Elevation: Copernicus DEM GLO-30, produced using Copernicus WorldDEM-30 © DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH 2014–2018, provided under COPERNICUS by the European Union and ESA.</li>
          <li>Indian Roads Congress, IRC:73-1980, Geometric Design Standards for Rural (Non-Urban) Highways, clause 9.4.</li>
          <li>Tottadi, K. K. and Mehar, A. (2024). <a href="https://doi.org/10.3389/ffutr.2024.1260051">doi:10.3389/ffutr.2024.1260051</a>, Table 5.</li>
          <li>Unit rates: <a href={RATES_URL}>Tamil Nadu Schedule of Rates 2024-25</a>, Highways Department, Annexure V.</li>
          <li>Crash effect: US Federal Highway Administration, <a href="https://www.fhwa.dot.gov/publications/research/safety/09046/">FHWA-HRT-09-046</a>, Safety Evaluation of Improved Curve Delineation.</li>
          <li>Chevron spacing: US Manual on Uniform Traffic Control Devices, typical spacing by curve radius.</li>
          <li>Base map: <a href="https://openfreemap.org">OpenFreeMap</a>, built on OpenMapTiles and OpenStreetMap.</li>
          <li>Voice: English warnings made with Kokoro-82M (Apache-2.0); Tamil warnings made with svara-TTS (Apache-2.0) and each checked by a Tamil speech recogniser from IIT Madras. Both run before publishing, so no speech service is used while riding.</li>
          <li>Type: Anek Tamil by Ek Type, SIL Open Font Licence.</li>
        </ul>
        <p className="muted">Built by Team Error404 for the Road Safety Hackathon 2027, IIT Madras.</p>
      </section>
    </div>
  )
}
