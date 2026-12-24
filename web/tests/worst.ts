import { bend } from './fixture'

// Worst realistic values for each field the pages render. Test and dev use only.
export const worst = [
  bend({ id: 'w1-n1', rank: 1, score: 64.5, road: 'கொல்லிமலை - சேந்தமங்கலம் - நாமக்கல் மாவட்ட முக்கிய சாலை', district: 'Kanniyakumari', radius_m: 9, v_safe: 11, v_advisory: 10, v_typical: 7, v_approach: 78, turn_deg: 359, grade_pct: null, posted: null, extrapolated: true }),
  bend({ id: 'w2-n2', rank: 2, score: 0, road: null, district: null, radius_m: 12400, length_m: 2400, turn_deg: 0, v_safe: 132, v_advisory: 130, v_typical: 78, v_approach: 40, posted: 100, extrapolated: true, conf: 'C' }),
  bend({ id: 'w3-n3', rank: 19529, score: 12.25, road: 'Tiruchirappalli–Chidambaram Road (Old National Highway 227, now State Highway 142)', district: 'Chengalpattu', grade_pct: 14.9, v_safe: 27, v_advisory: 25, v_typical: 27, v_approach: 27, posted: 120 }),
  bend({ id: 'w4-n4', rank: 4, road: 'NH 1', district: 'The Nilgiris', conf: 'B', extrapolated: false }),
]
