import { useEffect, useRef, useState } from 'react'
import type { Bend } from '../data'
import { gripUsed } from '../grip'

/** Drag the speed and watch a vehicle take this bend, drawn with its real radius and change of direction. */
export function RideTheBend({ bend: b }: { bend: Bend }) {
  const [kmh, setKmh] = useState(b.v_approach)
  const path = useRef<SVGPathElement>(null)
  const dot = useRef<SVGCircleElement>(null)
  const speed = useRef(kmh)
  useEffect(() => { speed.current = kmh })

  const r = b.radius_m, lead = r * 1.6, a = (Math.min(b.turn_deg, 200) * Math.PI) / 180
  const x = r - r * Math.cos(a), y = -r * Math.sin(a)
  const ex = x + lead * Math.sin(a), ey = y - lead * Math.cos(a)
  const road = `M0 ${lead} L0 0 A${r} ${r} 0 ${a > Math.PI ? 1 : 0} 1 ${x} ${y} L${ex} ${ey}`
  const left = Math.min(0, x, ex) - r * 0.35, right = Math.max(x, ex, a > Math.PI / 2 ? r * 2 * Math.sin(Math.min(a, Math.PI) / 2) ** 2 : 0) + r * 0.35
  const top = Math.min(y, ey, a > Math.PI / 2 ? -r : 0) - r * 0.35, bottom = Math.max(lead, ey) + r * 0.2

  useEffect(() => {
    const line = path.current!, length = line.getTotalLength()
    let at = 0, last = 0, frame = 0
    const put = () => { const p = line.getPointAtLength(at); dot.current!.setAttribute('cx', `${p.x}`); dot.current!.setAttribute('cy', `${p.y}`) }
    put()
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { at = lead + (r * a) / 2; put(); return }
    const step = (now: number) => {
      at = (at + (last ? Math.min(now - last, 100) : 0) / 1000 * (speed.current / 3.6)) % length // true speed on a road drawn to scale
      last = now
      put()
      frame = requestAnimationFrame(step)
    }
    // Only runs while it can be seen
    const seen = new IntersectionObserver(([e]) => { cancelAnimationFrame(frame); last = 0; if (e.isIntersecting) frame = requestAnimationFrame(step) })
    seen.observe(line)
    return () => { seen.disconnect(); cancelAnimationFrame(frame) }
  }, [road, lead, r, a])

  const grip = gripUsed(kmh, r), over = kmh > b.v_safe
  return (
    <div className={over ? 'ride-bend over' : 'ride-bend'}>
      <svg viewBox={`${left} ${top} ${right - left} ${bottom - top}`} aria-hidden="true">
        <path d={road} className="tar" strokeWidth={r * 0.36} />
        <path d={road} className="line" strokeWidth={r * 0.025} strokeDasharray={`${r * 0.14} ${r * 0.14}`} ref={path} />
        <circle r={r * 0.12} ref={dot} strokeWidth={r * 0.04} />
      </svg>
      <div>
        <label htmlFor="ride-speed">Take this bend at <b className="num">{kmh}</b> km/h</label>
        <input id="ride-speed" type="range" min={10} max={Math.max(80, b.v_approach)} value={kmh} onChange={(e) => setKmh(+e.target.value)} />
        <output htmlFor="ride-speed">
          {over ? `Too fast. It needs ${grip.toFixed(1)} times the sideways grip the road design allows.` : `Within the design limit of ${b.v_safe} km/h.`}
        </output>
      </div>
    </div>
  )
}
