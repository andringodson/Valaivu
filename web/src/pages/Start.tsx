import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import type { BendFile } from '../data'
import { BendMap } from '../parts/BendMap'
import { BendShape } from '../parts/BendShape'
import { defaultCosts, pickBest, treat } from '../plan'
import { count, number, rupees, useBends } from '../ui'
import '../start.css'

const VIDEO = 'https://github.com/andringodson/Valaivu/releases/download/demo/valaivu-demo.mp4'
const BUDGET = 5_000_000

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
          <li><Link to="/plan">Plan a budget</Link><p>Enter rupees, get a priced work list to download.</p></li>
          <li><Link to="/ride">Ride with warnings</Link><p>Spoken alerts in Tamil or English, even with no signal.</p></li>
        </ul>
      </section>
    </div>
  )
}

function Story({ file }: { file: BendFile }) {
  const steps = useRef<HTMLDivElement>(null)
  const [close, setClose] = useState(false)
  const first = useMemo(() => file.bends.reduce((a, b) => (b.rank < a.rank ? b : a)), [file])
  const fix = treat(first, defaultCosts)
  const planned = useMemo(() => pickBest(file.bends.filter((b) => b.conf !== 'C').map((b) => treat(b, defaultCosts)), BUDGET).chosen.length, [file])

  useEffect(() => {
    // A step is current while it crosses a line in the lower half of the screen, where text sits on phone and desktop alike
    const seen = new IntersectionObserver(
      (entries) => { for (const e of entries) if (e.isIntersecting) setClose('close' in (e.target as HTMLElement).dataset) },
      { rootMargin: '-65% 0px -34% 0px' },
    )
    for (const el of steps.current!.children) seen.observe(el)
    return () => seen.disconnect()
  }, [])

  const speeds = [['Arrives at', first.v_approach, 'arrive'], ['Typical on the bend', first.v_typical, ''], ['Safe on the bend', first.v_safe, 'safe']] as const
  return (
    <>
      <BendMap still bends={file.bends} top={first.score} selected={close ? first : undefined} />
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
        <section data-close>
          <h2>{first.road ?? 'An unnamed road'}{first.district && `, ${first.district}`}: ranked first</h2>
          <dl className="gap num">
            {speeds.map(([label, v, kind]) => (
              <div key={label} className={kind}><dt>{label}</dt><dd><i style={{ width: `${(v / first.v_approach) * 100}%` }} /><b>{v}</b> km/h</dd></div>
            ))}
          </dl>
          <p>A {number.format(first.radius_m)} m radius that turns {first.turn_deg}°. Speeds are modelled from the road’s shape, not measured on site.</p>
        </section>
        <section data-close>
          <div className="sign" role="img" aria-label={`Curve sign with an advisory speed of ${first.v_advisory} km/h`}>
            <BendShape turn={first.turn_deg} size={120} /><b className="num">{first.v_advisory}</b>
          </div>
          <h2>The fix is a few signs</h2>
          <p>{first.v_advisory} km/h is the safe speed rounded down, never up, by a rule we proved by machine. Chevrons, warning signs{fix.rumble && ' and rumble strips'} here would cost about {rupees.format(fix.cost)} with tax. {rupees.format(BUDGET)} treats {count(planned, 'bend')}.</p>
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
