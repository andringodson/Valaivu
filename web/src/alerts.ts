import type { Bend } from './data'

export type Fix = {
  lat: number
  lon: number
  accuracy: number // metres, 68% radius from the browser
  speed: number | null // m/s
  heading: number | null // degrees from north
  time: number // ms
}

export type Status = {
  state: 'waiting' | 'weak' | 'clear' | 'ahead'
  kmh: number | null
  next: { bend: Bend; distance: number } | null
  /** Set once per approach, at the moment sound and voice should play. */
  warn: Bend | null
}

const MAX_ACCURACY_M = 100
const LOOK_AHEAD_M = 1000
const CONE_DEG = 45
const MIN_MOVING = 2 // m/s; below this GPS heading is noise
const REACTION_S = 2.5 // IRC:73 reaction time
const SPEAK_S = 4 // time for the clip to finish
const SLOWING = 2 // m/s², gentle braking for a two-wheeler
const VOICE_GAP_MS = 5000

const rad = Math.PI / 180

export function distance(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const h = Math.sin(((b.lat - a.lat) * rad) / 2) ** 2
    + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lon - a.lon) * rad) / 2) ** 2
  return 2 * 6371000 * Math.asin(Math.sqrt(h))
}

export function bearing(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const dLon = (b.lon - a.lon) * rad
  const y = Math.sin(dLon) * Math.cos(b.lat * rad)
  const x = Math.cos(a.lat * rad) * Math.sin(b.lat * rad) - Math.sin(a.lat * rad) * Math.cos(b.lat * rad) * Math.cos(dLon)
  return (Math.atan2(y, x) / rad + 360) % 360
}

export const angleBetween = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180)

/** Distance needed to hear the warning, react and slow gently to the advisory speed (both in m/s). */
export const warnDistance = (speed: number, target: number) =>
  speed * (REACTION_S + SPEAK_S) + Math.max(0, speed ** 2 - target ** 2) / (2 * SLOWING)

/** Follows a stream of GPS fixes and says when to warn. Pure: no sound, no network, no storage. */
export function createAlerter(bends: Bend[]) {
  const warned = new Set<string>()
  let anchor: Fix | null = null
  let course: { heading: number; speed: number } | null = null
  let lastVoice = -Infinity

  return (fix: Fix): Status => {
    if (!(fix.accuracy <= MAX_ACCURACY_M)) return { state: 'weak', kmh: null, next: null, warn: null }

    // Work out direction from real movement, for phones that do not report it
    if (!anchor || fix.time - anchor.time > 30_000) {
      anchor = fix
      course = null
    } else if (distance(anchor, fix) > Math.max(15, fix.accuracy)) {
      course = { heading: bearing(anchor, fix), speed: (distance(anchor, fix) * 1000) / Math.max(1, fix.time - anchor.time) }
      anchor = fix
    }
    const speed = fix.speed ?? course?.speed ?? null
    const heading = fix.heading != null && !Number.isNaN(fix.heading) && (speed ?? 0) >= MIN_MOVING ? fix.heading : course?.heading
    const kmh = speed == null ? null : speed * 3.6
    if (heading == null || speed == null) return { state: 'waiting', kmh, next: null, warn: null }

    let next: Status['next'] = null
    let warn: Status['warn'] = null
    let warnAt = Infinity
    for (const bend of bends) {
      if (Math.abs(bend.lat - fix.lat) > 0.01) continue // about 1.1 km, cheaper than trigonometry
      const d = distance(fix, bend)
      if (d > LOOK_AHEAD_M) continue
      if (angleBetween(bearing(fix, bend), heading) > CONE_DEG) {
        if (d > 150) warned.delete(bend.id) // passed it, so warn again on the way back
        continue
      }
      if (!next || d < next.distance) next = { bend, distance: d }
      const target = bend.v_advisory / 3.6
      const trigger = warnDistance(speed, target) + fix.accuracy + bend.length_m / 2
      if (speed > target && d <= trigger && d < warnAt && !warned.has(bend.id)) {
        warn = bend
        warnAt = d
      }
    }
    // Do not talk over the last warning; an unspoken bend stays unwarned and is tried on the next fix
    if (warn && fix.time - lastVoice < VOICE_GAP_MS) warn = null
    if (warn) {
      warned.add(warn.id)
      lastVoice = fix.time
    }
    return { state: next ? 'ahead' : 'clear', kmh, next, warn }
  }
}
