import { Link } from 'react-router'
import model from '../../../config/model.json'
import type { Bend } from '../data'
import { number } from '../ui'
import { BendShape } from './BendShape'
import { CONFIDENCE } from './Confidence'
import { CLASS_NAME, Road } from './Road'

const { radius_min_m, radius_max_m } = model.v85_curve
const gap = (d: number) => (d > 0 ? `${d} km/h above` : d < 0 ? `${-d} km/h below` : 'equal to')

export function BendDetail({ bend: b, total, back }: { bend: Bend; total: number; back: string }) {
  const speeds = [
    ['Arriving at the bend', b.v_approach, 'modelled'],
    ['Typical on the bend', b.v_typical, 'modelled, 85th percentile'],
    ['Safe on the bend', b.v_safe, 'from radius, IRC:73'],
    ['Posted limit', b.posted, 'from OpenStreetMap'],
  ] as const
  const top = Math.max(100, ...speeds.map(([, v]) => v ?? 0))
  const drop = b.v_approach - b.v_safe
  const at = `${b.lat},${b.lon}`
  return (
    <article className="detail">
      <Link to={back}>Back to the list</Link>
      <header>
        <BendShape turn={b.turn_deg} size={72} />
        <div>
          <p className="muted">Check this bend</p>
          <h1><Road bend={b} /></h1>
          <p className="muted">{[b.district ?? 'District not known', `${CLASS_NAME[b.cls]} road`, `rank ${number.format(b.rank)} of ${number.format(total)}`].join(', ')}</p>
        </div>
      </header>

      <section>
        <h2>Speeds <span className="muted small">km/h</span></h2>
        <dl className="speeds">
          {speeds.map(([label, v, source]) => (
            <div key={label}>
              <dt>{label} <span className="muted">{source}</span></dt>
              <dd className="num">
                {v == null ? <span className="muted">Not mapped</span> : <><i style={{ width: `${(v / top) * 100}%` }} /><b>{v}</b></>}
              </dd>
            </div>
          ))}
        </dl>
        <p className="advice">Suggested advisory speed <b className="plate num">{b.v_advisory}</b></p>
        {b.v_advisory >= Math.min(b.posted ?? Infinity, b.v_approach) && (
          <p className="muted">This is not below the {b.posted != null && b.posted <= b.v_approach ? 'posted limit' : 'approach speed'}, so an advisory plate adds little here.</p>
        )}
        {b.extrapolated && (
          <p className="flag"><b>Outside the speed model’s tested range.</b> The model was fitted on bends of {radius_min_m} to {radius_max_m} m radius, so treat the typical speed here as a rough guide.</p>
        )}
      </section>

      <section>
        <h2>Why it ranks here</h2>
        <p>Score {b.score} out of 100, from three parts of the road’s shape:</p>
        <ul className="parts">
          <li>Typical speed is {gap(b.v_typical - b.v_safe)} the safe speed.</li>
          <li>{drop > 0 ? `Traffic must shed ${drop} km/h between the approach and the bend.` : 'Traffic is not expected to arrive faster than the safe speed.'}</li>
          <li>{b.grade_pct == null ? 'Slope is not known, so it adds nothing.' : `Slope through the bend is ${b.grade_pct}%.`}</li>
        </ul>
        <p className="muted small">The score does not use crash records or traffic counts.</p>
      </section>

      <section>
        <h2>Shape</h2>
        <dl className="facts num">
          <div><dt>Radius</dt><dd>{number.format(b.radius_m)} m</dd></div>
          <div><dt>Curve length</dt><dd>{number.format(b.length_m)} m</dd></div>
          <div><dt>Change of direction</dt><dd>{b.turn_deg}°</dd></div>
          <div><dt>Slope</dt><dd>{b.grade_pct == null ? 'Not known' : `${b.grade_pct}%`}</dd></div>
        </dl>
        <p><b>Confidence {b.conf}.</b> {CONFIDENCE[b.conf]}</p>
      </section>

      <section>
        <h2>Look before you decide</h2>
        <p className="muted">Map data cannot show whether a sign is already there. Look at the place first.</p>
        <p className="row">
          <a className="button primary" href={`https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${at}`} target="_blank" rel="noreferrer">Open street view</a>
          <a className="button" href={`https://www.google.com/maps/search/?api=1&query=${at}`} target="_blank" rel="noreferrer">Open in Google Maps</a>
          <a className="button" href={`https://www.openstreetmap.org/?mlat=${b.lat}&mlon=${b.lon}#map=18/${b.lat}/${b.lon}`} target="_blank" rel="noreferrer">Open in OpenStreetMap</a>
        </p>
        <p className="muted small num">{at}</p>
      </section>
    </article>
  )
}
