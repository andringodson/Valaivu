import { expect, test } from 'vitest'
import { bend } from '../tests/fixture'
import { createAlerter } from './alerts'
import { demoRoute, simulate } from './sim'

const at = (id: string, north: number, road = 'R1') => bend({ id, road, lat: 11 + north / 111_195, lon: 78 })

test('chains the busiest road from one end', () => {
  const route = demoRoute([at('b', 2000), at('x', 500, 'R2'), at('a', 0), at('c', 5000), at('d', 3000)])
  expect(route?.road).toBe('R1')
  expect(route?.path.map((b) => b.id)).toEqual(['c', 'd', 'b', 'a'])
  expect(demoRoute([at('a', 0)])).toBeNull()
})

test('a simulated drive warns once for each bend after the first', () => {
  const route = demoRoute([at('a', 0), at('b', 3000), at('c', 3600), at('d', 9000)])!
  const alerter = createAlerter(route.path)
  const warned = [...simulate(route.path)].map(alerter).flatMap((s) => (s.warn ? [s.warn.id] : []))
  expect(warned).toEqual(['c', 'b', 'a'])
})
