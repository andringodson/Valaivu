import { expect, test } from 'vitest'
import { bend } from '../tests/fixture'
import { defaultCosts, pickBest, treat, type Treatment } from './plan'

const item = (score: number, cost: number, rank = 1): Treatment => ({ bend: bend({ score, rank, id: `${rank}` }), cost, chevrons: 4, rumble: false })
const cost = (ts: Treatment[]) => ts.reduce((s, t) => s + t.cost, 0)

test('counts chevrons and adds rumble strips only for a large speed drop', () => {
  const c = { ...defaultCosts, tax: 0 }
  // 60 m at 12 m spacing: 6 places, 2 faces each
  expect(treat(bend(), c)).toMatchObject({ chevrons: 12, rumble: true, cost: 12 * 4316 + 2 * 6900 + 28 * 890 })
  expect(treat(bend({ v_approach: 54 }), c)).toMatchObject({ rumble: false, cost: 12 * 4316 + 2 * 6900 })
  expect(treat(bend({ v_approach: 55 }), c).rumble).toBe(true)
  expect(treat(bend({ v_approach: 54 }), { ...c, tax: 18 }).cost).toBe(Math.round((12 * 4316 + 13800) * 1.18))
})

test('handles no money, no bends and a budget below the cheapest bend', () => {
  expect(pickBest([item(9, 100)], 0).chosen).toEqual([])
  expect(pickBest([], 1000).chosen).toEqual([])
  expect(pickBest([item(9, 100)], 99)).toMatchObject({ chosen: [], limit: 0 })
})

test('takes a bend that costs exactly the budget, and all of them when money is plenty', () => {
  expect(pickBest([item(9, 100)], 100).chosen).toHaveLength(1)
  expect(pickBest([item(9, 100), item(5, 50, 2)], 1e9).chosen).toHaveLength(2)
})

test('is not fooled by a cheap bend with the best score per rupee', () => {
  expect(pickBest([item(10, 10), item(90, 100, 2)], 100).total).toBe(90)
})

test('matches brute force on small random cases', () => {
  let seed = 7
  const rand = (n: number) => (seed = (seed * 48271) % 2147483647) % n
  for (let round = 0; round < 200; round++) {
    const items = Array.from({ length: 10 }, (_, i) => item(1 + rand(100), 1 + rand(60), i + 1))
    const budget = rand(250)
    let want = 0
    for (let mask = 0; mask < 1024; mask++) {
      const set = items.filter((_, i) => mask & (1 << i))
      if (cost(set) <= budget) want = Math.max(want, set.reduce((s, t) => s + t.bend.score, 0))
    }
    const got = pickBest(items, budget)
    expect(got.total).toBe(want)
    expect(got.limit).toBe(want)
    expect(cost(got.chosen)).toBeLessThanOrEqual(budget)
  }
})

test('stays quick and near-perfect with 40,000 bends', () => {
  let seed = 11
  const rand = (n: number) => (seed = (seed * 48271) % 2147483647) % n
  const items = Array.from({ length: 40_000 }, (_, i) => item(1 + rand(1000) / 10, 40_000 + rand(200_000), i + 1))
  const start = performance.now()
  const { chosen, total, limit } = pickBest(items, 10_000_000)
  expect(performance.now() - start).toBeLessThan(2000)
  expect(cost(chosen)).toBeLessThanOrEqual(10_000_000)
  expect(total / limit).toBeGreaterThan(0.99)
})
