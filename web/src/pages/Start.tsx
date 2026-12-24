import { lazy, Suspense, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import type { BendFile } from '../data'
import { BendShape } from '../parts/BendShape'
import { RideTheBend } from '../parts/RideTheBend'
import { defaultCosts, pickBest, treat } from '../plan'
import { count, number, rupees, useBends } from '../ui'
import '../start.css'

const BendMap = lazy(() => import('../parts/BendMap').then((m) => ({ default: m.BendMap })))
const VIDEO = 'https://github.com/andringodson/Valaivu/releases/download/demo/valaivu-demo.mp4'

/** The idea in one scroll: the map stays put and follows the text from the whole state to the bend ranked first. */
export default function Start() {
  const { data: file, isPending } = useBends()
  return (
    <div className="start">
      <div className="story">
        <header className="hero">
          <h1>Fix the bend before the deaths are counted</h1>
          <p>Valaivu finds the bends on Tamil Nadu’s major roads where vehicles are likely to arrive faster than the road allows, and tells an engineer which to sign first.</p>
          <p className="row">
            <Link className="button dark" to="/">Open the bend map</Link>
            <a className="button clear" href={VIDEO}>Watch the 2-minute demo</a>
          </p>
        </header>
        {file?.bends.length ? <Story file={file} /> : <p className="wait" role="status">{isPending ? 'Loading bends…' : 'The bend data did not load. Reload the page to see the map.'}</p>}
      </div>
      <section className="doors">
        <h2>Try it yourself</h2>
        <ul>
          <li><Link to="/">Find a bend</Link><p>Every bend, ranked, on a map. Filter by road or district.</p></li>
          <li><Link to="/plan?budget=5000000">Plan a budget</Link><p>Enter rupees, get a priced work list to download.</p></li>
          <li><Link to="/ride">Ride with warnings</Link><p>Spoken alerts in Tamil or English, even with no signal.</p></li>
        </ul>
      </section>
    </div>
  )
}

function Story({ file }: { file: BendFile }) {
  const steps = useRef<HTMLDivElement>(null)
  const [view, setView] = useState('')
  const [budget, setBudget] = useState(5_000_000)
  const spend = useDeferredValue(budget)
  const first = useMemo(() => file.bends.reduce((a, b) => (b.rank < a.rank ? b : a)), [file])
  const fix = treat(first, defaultCosts)
  const pool = useMemo(() => file.bends.filter((b) => b.conf !== 'C').map((b) => treat(b, defaultCosts)), [file])
  const chosen = useMemo(() => pickBest(pool, spend).chosen.map((t) => t.bend), [pool, spend])

  useEffect(() => {
    // A step is current while it crosses a line in the lower half of the screen, where text sits on phone and desktop alike
    const seen = new IntersectionObserver(
      (entries) => { for (const e of entries) if (e.isIntersecting) setView((e.target as HTMLElement).dataset.view ?? '') },
      { rootMargin: '-65% 0px -34% 0px' },
    )
    for (const el of steps.current!.children) seen.observe(el)
    return () => seen.disconnect()
  }, [])

  const speeds = [['Arrives at', first.v_approach, 'arrive'], ['Typical on the bend', first.v_typical, ''], ['Safe on the bend', first.v_safe, 'safe']] as const
  return (
    <>
      <Suspense fallback={<div className="map-wrap" />}><BendMap still bends={file.bends} top={first.score} selected={view === 'close' ? first : undefined} chosen={view === 'plan' ? chosen : undefined} /></Suspense>
      <div className="steps" ref={steps}>
        <section>
          <h2>No state has more crashes on curved roads</h2>
          <dl className="big num">
            <div><dt>accidents in Tamil Nadu, 2024</dt><dd>9,333</dd></div>
            <div><dt>deaths</dt><dd>2,438</dd></div>
          </dl>
          <p>A place becomes an official black spot only after 5 serious crashes or 10 deaths in three years.</p>
          <p className="muted small">MoRTH, Road Accidents in India 2024. Police record the road feature; it does not mean the curve caused the crash.</p>
        </section>
        <section>
          <h2>So we measured the road instead</h2>
          <p>Each dot is one of {count(file.count, 'bend')}, found in open map data. Darker means a bigger gap between how fast vehicles arrive and how fast the bend can be taken.</p>
        </section>
        <section data-view="close">
          <h2>{first.road ?? 'An unnamed road'}{first.district && `, ${first.district}`}: ranked first</h2>
          <dl className="gap num">
            {speeds.map(([label, v, kind]) => (
              <div key={label} className={kind}><dt>{label}</dt><dd><i style={{ width: `${(v / first.v_approach) * 100}%` }} /><b>{v}</b> km/h</dd></div>
            ))}
          </dl>
        </section>
        <section data-view="close">
          <h2>Take it yourself</h2>
          <RideTheBend bend={first} />
          <p>A {number.format(first.radius_m)} m radius that turns {first.turn_deg}°. The road is drawn to scale and the vehicle moves at the speed you set. Speeds are modelled, not measured on site.</p>
        </section>
        <section data-view="close">
          <div className="sign" role="img" aria-label={`Curve sign with an advisory speed of ${first.v_advisory} km/h`}>
            <BendShape turn={first.turn_deg} size={120} /><b className="num">{first.v_advisory}</b>
          </div>
          <h2>The fix is a few signs</h2>
          <p>{first.v_advisory} km/h is the safe speed rounded down, never up, by a rule we proved by machine. Chevrons, warning signs{fix.rumble && ' and rumble strips'} here would cost about {rupees.format(fix.cost)} with tax.</p>
        </section>
        <section data-view="plan">
          <h2>Now spend a budget</h2>
          <label htmlFor="spend">You have <b className="num">{rupees.format(budget)}</b></label>
          <input id="spend" type="range" min={500_000} max={20_000_000} step={500_000} value={budget} onChange={(e) => setBudget(+e.target.value)} />
          <dl className="big num">
            <div><dt>bends to treat, yellow on the map</dt><dd>{number.format(chosen.length)}</dd></div>
            <div><dt>districts</dt><dd>{new Set(chosen.map((b) => b.district)).size}</dd></div>
          </dl>
          <p><Link to={`/plan?budget=${budget}`}>See the work list and prices</Link></p>
        </section>
        <section>
          <h2>What it cannot say yet</h2>
          <p>Our crash test did not pass: within a district, 15 reported crash sites scored no higher than random points. Valaivu screens road shape. It does not predict crashes, and an engineer should look at each bend first.</p>
          <p><Link to="/method">See every test, pass and fail</Link></p>
        </section>
      </div>
    </>
  )
}
