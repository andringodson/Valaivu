import { expect, test } from 'vitest'
import { gripUsed } from './grip'

test('the safe speed of the first-ranked bend sits at the design limit', () => {
  expect(gripUsed(28, 29)).toBeLessThanOrEqual(1)
  expect(gripUsed(29, 29)).toBeGreaterThan(1)
  expect(gripUsed(70, 29)).toBeCloseTo(8.4, 1)
  expect(gripUsed(5, 300)).toBe(0) // the banking alone is enough
})
