import type { Bend, BendFile } from '../src/data'

// SAMPLE DATA for tests only. These bends are made up. Never import this from src/ pages.
export const bend = (over: Partial<Bend> = {}): Bend => ({
  id: 'w1-n1', lat: 11.8, lon: 78.2, road: 'SAMPLE 1', cls: 'secondary', district: 'Sample East',
  radius_m: 40, length_m: 60, turn_deg: 90, grade_pct: 5, v_safe: 33, v_advisory: 30, v_typical: 45,
  v_approach: 60, posted: null, extrapolated: true, conf: 'A', score: 80, rank: 1, ...over,
})

const roads = ['SAMPLE 1', 'SAMPLE 2', null]
const districts = ['Sample East', 'Sample West']
const cls = ['secondary', 'primary', 'trunk'] as const
const conf = ['A', 'B', 'C'] as const

/** Bends strung north along a line, 400 m apart. */
export const sampleFile = (n = 60): BendFile => ({
  generated_at: '2026-12-01T00:00:00Z', osm_timestamp: '2026-11-30T00:00:00Z', count: n,
  bends: Array.from({ length: n }, (_, i) => bend({
    id: `w${i + 1}-n${i + 1}`, lat: 11.7 + i * 0.0036, lon: 78.2, road: roads[i % 3], district: districts[i % 2],
    cls: cls[i % 3], conf: conf[i % 3], score: Math.round(1000 - (i * 900) / n) / 10, rank: i + 1,
  })),
})
