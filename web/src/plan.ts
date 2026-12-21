import type { Bend } from './data'

/** Tamil Nadu Schedule of Rates 2024-25 (w.e.f. 15.07.2024), Highways Department, Annexure V. Rates exclude GST. */
export const RATES_URL =
  'https://d2facr2wyrkyod.cloudfront.net/Data+Bank/TN+STATE+PWD/TNPWD%20SOR/PWD/SOR%202024-25%20VOL%201.pdf'

export const COSTS = {
  chevron: { value: 4316, label: 'One chevron sign', unit: '₹ each', source: 'HW-W0074, 60 × 45 cm reflective sign with post and footing, the nearest item to a chevron' },
  warning: { value: 6900, label: 'Curve warning sign with speed plate', unit: '₹ each', source: 'HW-W0077, 90 cm triangle with definition board, post and footing' },
  marking: { value: 890, label: 'Thermoplastic marking', unit: '₹ per m²', source: 'HW-W0089, hot applied, 2.5 mm thick' },
  rumbleArea: { value: 28, label: 'Marking laid for rumble strips', unit: 'm² per bend', source: null },
  rumbleGap: { value: 25, label: 'Add rumble strips when approach speed is above the advisory speed by', unit: 'km/h or more', source: null },
  tax: { value: 18, label: 'GST and other add-ons', unit: '%', source: null },
} as const

export type CostKey = keyof typeof COSTS
export type Costs = Record<CostKey, number>
export const defaultCosts = Object.fromEntries(Object.entries(COSTS).map(([k, c]) => [k, c.value])) as Costs

/** US MUTCD typical chevron spacing by curve radius, converted from feet. */
const chevronSpacing = (radius: number) => (radius < 61 ? 12 : radius <= 122 ? 24 : radius <= 213 ? 37 : radius <= 381 ? 49 : 61)

export type Treatment = { bend: Bend; chevrons: number; rumble: boolean; cost: number }

export function treat(bend: Bend, c: Costs): Treatment {
  const chevrons = 2 * (Math.ceil(bend.length_m / chevronSpacing(bend.radius_m)) + 1) // one face for each direction
  const rumble = bend.v_approach - bend.v_advisory >= c.rumbleGap
  const net = chevrons * c.chevron + 2 * c.warning + (rumble ? c.rumbleArea * c.marking : 0)
  return { bend, chevrons, rumble, cost: Math.round(net * (1 + c.tax / 100)) }
}

const MAX_STEPS = 200_000

/**
 * Highest total score that fits the budget: depth-first search, best score per rupee first,
 * cutting branches that cannot beat the best plan so far.
 * shortcut: stops after MAX_STEPS and then `limit` tells how far from perfect the plan can be at most; use an ILP solver if that gap ever matters.
 */
export function pickBest(all: Treatment[], budget: number) {
  const items = all
    .filter((t) => t.cost <= budget && t.bend.score > 0)
    .sort((a, b) => b.bend.score * a.cost - a.bend.score * b.cost || a.bend.rank - b.bend.rank)
  const cost = [0], score = [0]
  items.forEach((t, i) => { cost.push(cost[i] + t.cost); score.push(score[i] + t.bend.score) })

  // Best score possible from item i on with `left` rupees, if the last item could be split
  const bound = (i: number, left: number) => {
    let lo = i, hi = items.length
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1
      if (cost[mid] - cost[i] <= left) lo = mid
      else hi = mid - 1
    }
    const rest = left - (cost[lo] - cost[i])
    return score[lo] - score[i] + (lo < items.length ? (rest * items[lo].bend.score) / items[lo].cost : 0)
  }

  type Picked = { item: Treatment; prev: Picked } | null
  let best = { total: 0, picked: null as Picked }
  const stack = [{ i: 0, left: budget, total: 0, picked: null as Picked }]
  let steps = 0
  while (stack.length && steps++ < MAX_STEPS) {
    const { i, left, total, picked } = stack.pop()!
    if (total > best.total) best = { total, picked }
    if (i === items.length || total + bound(i, left) <= best.total + 1e-9) continue
    stack.push({ i: i + 1, left, total, picked })
    const item = items[i]
    if (item.cost <= left)
      stack.push({ i: i + 1, left: left - item.cost, total: total + item.bend.score, picked: { item, prev: picked } })
  }

  const chosen: Treatment[] = []
  for (let p = best.picked; p; p = p.prev) chosen.push(p.item)
  chosen.sort((a, b) => a.bend.rank - b.bend.rank)
  return { chosen, total: best.total, limit: stack.length ? bound(0, budget) : best.total }
}
