import { bearing, distance, type Fix } from './alerts'
import type { Bend } from './data'

/** The road in the list with the most bends, its bends chained nearest-first from one end. */
export function demoRoute(bends: Bend[]) {
  const counts = new Map<string, number>()
  for (const b of bends) if (b.road) counts.set(b.road, (counts.get(b.road) ?? 0) + 1)
  const road = [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0]
  const left = bends.filter((b) => b.road === road)
  if (left.length < 2) return null
  // Start at the bend farthest from the first one: an end of the road
  let at = left.reduce((far, b) => (distance(left[0], b) > distance(left[0], far) ? b : far))
  const path = [at]
  left.splice(left.indexOf(at), 1)
  while (left.length) {
    const next = left.reduce((near, b) => (distance(at, b) < distance(at, near) ? b : near))
    left.splice(left.indexOf(next), 1)
    path.push((at = next))
  }
  return { road: road!, path }
}

const LEAD_M = 1200 // long straights are cut to this, so the demo reaches a bend quickly

/** Simulated GPS fixes, one a second, driving straight from bend to bend at each bend's approach speed. */
export function* simulate(path: Bend[]): Generator<Fix> {
  let time = 0
  for (let i = 0; i + 1 < path.length; i++) {
    const [a, b] = [path[i], path[i + 1]]
    const length = distance(a, b), heading = bearing(a, b), speed = b.v_approach / 3.6
    for (let s = Math.max(0, length - LEAD_M); s < length; s += speed) {
      const f = s / length
      yield { lat: a.lat + (b.lat - a.lat) * f, lon: a.lon + (b.lon - a.lon) * f, accuracy: 8, speed, heading, time: (time += 1000) }
    }
    time += 60_000 // a gap where a straight was cut, so direction is worked out afresh
  }
}
