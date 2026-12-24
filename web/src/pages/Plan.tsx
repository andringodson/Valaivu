import { useDeferredValue, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import type { BendFile } from '../data'
import { toCsv } from '../csv'
import { COSTS, defaultCosts, pickBest, RATES_URL, treat, type CostKey, type Costs } from '../plan'
import { CLASS_NAME, Road } from '../parts/Road'
import { day, number, rupees, WithBends } from '../ui'

const FHWA_URL = 'https://www.fhwa.dot.gov/publications/research/safety/09046/'
const FHWA_REDUCTION = 0.18

export default function Plan() {
  return <WithBends>{(file) => <Planner file={file} />}</WithBends>
}

/** Reads a non-negative number from the address, or the fallback. */
const read = (params: URLSearchParams, key: string, fallback: number) => {
  const v = Number(params.get(key) ?? NaN)
  return Number.isFinite(v) && v >= 0 ? v : fallback
}

function Planner({ file }: { file: BendFile }) {
  const [params, setParams] = useSearchParams()
  const set = (key: string, value: string) =>
    setParams((p) => { if (value === '') p.delete(key); else p.set(key, value); return p }, { replace: true })

  const budget = read(params, 'budget', 0)
  const district = params.get('district') ?? ''
  const withC = params.get('c') === '1'
  const costs = Object.fromEntries((Object.keys(COSTS) as CostKey[]).map((k) => [k, read(params, k, defaultCosts[k])])) as Costs
  const crashes = params.get('crashes') ?? ''
  const madeFor = params.get('data')

  const districts = useMemo(() => [...new Set(file.bends.map((b) => b.district))].filter((d) => d != null).sort(), [file])
  const inputs = useDeferredValue(JSON.stringify({ budget, district, withC, costs }))
  const plan = useMemo(() => {
    const { budget, district, withC, costs } = JSON.parse(inputs)
    const pool = file.bends.filter((b) => (withC || b.conf !== 'C') && (!district || b.district === district)).map((b) => treat(b, costs))
    return { ...pickBest(pool, budget), pool }
  }, [file, inputs])
  const spent = plan.chosen.reduce((s, t) => s + t.cost, 0)
  const chosenIds = new Set(plan.chosen.map((t) => t.bend.id))
  const lowest = Math.max(0, ...plan.chosen.map((t) => t.bend.rank))
  const missed = plan.pool.filter((t) => !chosenIds.has(t.bend.id) && t.bend.rank < lowest).sort((a, b) => a.bend.rank - b.bend.rank).slice(0, 5)
  const avoided = Number(crashes) * FHWA_REDUCTION

  const download = () => {
    const rows = plan.chosen.map(({ bend: b, chevrons, rumble, cost }) => [
      b.rank, b.id, b.road, b.district, CLASS_NAME[b.cls], b.lat, b.lon, b.radius_m, b.v_approach, b.v_advisory, b.conf, b.score, chevrons, rumble ? 'yes' : 'no', cost,
    ])
    const csv = toCsv([
      ['Rank', 'Bend id', 'Road', 'District', 'Class', 'Latitude', 'Longitude', 'Radius m', 'Approach km/h', 'Advisory km/h', 'Confidence', 'Score', 'Chevron signs', 'Rumble strips', 'Cost ₹ incl. add-ons'],
      ...rows,
    ])
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    a.download = `valaivu-plan-${budget}.csv`
    a.click()
    URL.revokeObjectURL(a.href)
  }
  const [copied, setCopied] = useState(false)
  const share = async () => {
    const url = new URL(location.href)
    url.searchParams.set('data', file.generated_at)
    setParams(url.searchParams, { replace: true })
    setCopied(await navigator.clipboard?.writeText(url.href).then(() => true, () => false))
  }

  return (
    <div className="page plan">
      <header className="prose">
        <h1>What to fix with your budget</h1>
        <p className="muted">
          Enter the money you have. Valaivu picks the bends that add up to the highest risk score for that amount.
          Each gets chevrons, two warning signs with speed plates and, where traffic arrives much too fast, rumble strips. Data: OpenStreetMap, {day(file.osm_timestamp)}.
        </p>
      </header>
      {madeFor && madeFor !== file.generated_at && (
        <p className="flag" role="alert">This link was made with the data of {day(madeFor)}. The bends have been updated since, so the list may differ.</p>
      )}

      <section className="plan-inputs" aria-label="Plan settings">
        <label className="field budget">Budget in rupees
          <input inputMode="numeric" value={budget || ''} placeholder="for example 5000000" onChange={(e) => set('budget', e.target.value.replace(/\D/g, ''))} />
          <span className="num">{budget ? rupees.format(budget) : ' '}</span>
        </label>
        <div className="quick no-print" role="group" aria-label="Quick budgets">
          {([['₹10 lakh', 1e6], ['₹50 lakh', 5e6], ['₹1 crore', 1e7], ['₹5 crore', 5e7]] as const).map(([label, v]) => (
            <button key={v} aria-pressed={budget === v} onClick={() => set('budget', String(v))}>{label}</button>
          ))}
        </div>
        <label className="field">District
          <select value={district} onChange={(e) => set('district', e.target.value)}>
            <option value="">All of Tamil Nadu</option>
            {districts.map((d) => <option key={d}>{d}</option>)}
          </select>
        </label>
        <label className="check"><input type="checkbox" checked={withC} onChange={(e) => set('c', e.target.checked ? '1' : '')} />Include grade C bends, which need a site check first</label>
      </section>

      <section className="result" aria-live="polite">
        <div className="totals num">
          <div><b>{number.format(plan.chosen.length)}</b> {plan.chosen.length === 1 ? 'bend' : 'bends'}</div>
          <div><b>{rupees.format(spent)}</b> spent</div>
          <div><b>{rupees.format(Math.max(0, budget - spent))}</b> left</div>
        </div>
        {plan.limit > plan.total + 1e-6 && (
          <p className="muted small">The search stopped early. This plan is within {(100 * (1 - plan.total / plan.limit)).toFixed(2)}% of the best possible total score.</p>
        )}
        {budget > 0 && plan.chosen.length === 0 && plan.pool.length > 0 && <p>No bend can be treated for this amount. The cheapest costs {rupees.format(Math.min(...plan.pool.map((t) => t.cost)))}.</p>}
        <div className="row no-print">
          <button className="primary" disabled={!plan.chosen.length} onClick={download}>Download CSV</button>
          <button disabled={!plan.chosen.length} onClick={() => print()}>Print</button>
          <button onClick={share}>Copy link to this plan</button>
          <span role="status" className="muted small">{copied && 'Link copied'}</span>
        </div>
      </section>

      {plan.chosen.length > 0 && (
        <section>
          <h2>Bends to treat</h2>
          <div className="scroll">
            <table className="bends num">
              <thead><tr><th scope="col">Rank</th><th scope="col" className="col-road">Road</th><th scope="col">Chevrons</th><th scope="col">Rumble strips</th><th scope="col">Cost</th></tr></thead>
              <tbody>
                {plan.chosen.map(({ bend: b, chevrons, rumble, cost }) => (
                  <tr key={b.id}>
                    <td>{number.format(b.rank)}</td>
                    <td className="col-road"><div><Link to={`/bend/${b.id}`}><Road bend={b} /></Link><span className="muted small">{b.district ?? 'District not known'}, confidence {b.conf}</span></div></td>
                    <td>{chevrons}</td>
                    <td>{rumble ? 'Yes' : 'No'}</td>
                    <td>{rupees.format(cost)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {missed.length > 0 && (
            <details className="missed">
              <summary>Why some higher-ranked bends are not on the list</summary>
              <p className="muted">The plan buys the most total risk score for the money, so one costly bend can give way to several cheaper ones.</p>
              <ul>{missed.map((t) => <li key={t.bend.id}>Rank {t.bend.rank}, {t.bend.road ?? 'unnamed road'}: {rupees.format(t.cost)}</li>)}</ul>
            </details>
          )}
        </section>
      )}

      <section className="scenario">
        <h2>What it could do: a scenario</h2>
        <p className="prose">
          A United States study found an 18% drop in injury and fatal crashes after curve signs and delineation were improved at bends in Connecticut and Washington
          (<a href={FHWA_URL}>FHWA-HRT-09-046</a>). That is US evidence. Indian roads, vehicles and riders differ, so treat it as a scenario, not a forecast.
        </p>
        <label className="field">Injury and fatal crashes per year on the chosen bends, from your own records
          <input inputMode="numeric" value={crashes} onChange={(e) => set('crashes', e.target.value.replace(/\D/g, ''))} />
        </label>
        {crashes !== '' && (
          <p>If the US result held here, about <b className="num">{avoided.toFixed(1)}</b> of {crashes === '1' ? 'that 1 crash' : `those ${number.format(Number(crashes))} crashes`} a year would not happen.</p>
        )}
      </section>

      <section className="costs">
        <h2>Unit costs</h2>
        <p className="muted prose">
          Rates are from the <a href={RATES_URL}>Tamil Nadu Schedule of Rates 2024-25</a>, Highways Department, Annexure V, and exclude GST.
          Sign rates include the post and footing. Edit any value to match your own estimate.
        </p>
        <div className="cost-grid">
          {(Object.keys(COSTS) as CostKey[]).map((k) => (
            <label className="field" key={k}>
              <span>{COSTS[k].label} <span className="unit">{COSTS[k].unit}</span></span>
              <input inputMode="decimal" value={params.get(k) ?? COSTS[k].value} onChange={(e) => set(k, e.target.value.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1'))} />
              <span className="small">{COSTS[k].source ?? <span className="tag">Assumption</span>}</span>
            </label>
          ))}
        </div>
        <button className="no-print" onClick={() => setParams((p) => { Object.keys(COSTS).forEach((k) => p.delete(k)); return p }, { replace: true })}>Reset unit costs</button>
        <p className="muted small prose">
          Chevron count: one sign every 12 to 61 m along the curve depending on radius, following the typical spacing in the US MUTCD, facing both directions.
          Quantities are for ranking only; a site survey sets the real ones.
        </p>
      </section>
    </div>
  )
}
