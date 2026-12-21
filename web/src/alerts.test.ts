import { expect, test } from 'vitest'
import { bend } from '../tests/fixture'
import { angleBetween, bearing, createAlerter, distance, warnDistance, type Fix } from './alerts'

const M = 1 / 111_195 // degrees of latitude in one metre
const at = (north: number, over: Partial<Fix> = {}): Fix => ({
  lat: 11 + north * M, lon: 78, accuracy: 5, speed: 60 / 3.6, heading: 0, time: 0, ...over,
})
const target = bend({ lat: 11 + 1000 * M, lon: 78 })

/** Drive past in one-second steps and return the positions where a warning fired. */
const drive = (step: number, from: number, to: number, over: Partial<Fix> = {}, bends = [target], alerter = createAlerter(bends)) => {
  const fired: number[] = []
  for (let p = from, t = 0; step > 0 ? p <= to : p >= to; p += step, t += 1000)
    if (alerter(at(p, { time: t, heading: step > 0 ? 0 : 180, ...over })).warn) fired.push(p)
  return fired
}

test('geometry basics', () => {
  expect(distance(at(0), at(1000))).toBeCloseTo(1000, 0)
  expect(bearing(at(0), at(10))).toBeCloseTo(0)
  expect(bearing(at(10), at(0))).toBeCloseTo(180)
  expect(angleBetween(350, 10)).toBe(20)
})

test('warns once, early enough to slow down', () => {
  const fired = drive(60 / 3.6, 0, 1500)
  expect(fired).toHaveLength(1)
  expect(1000 - fired[0]).toBeGreaterThan(warnDistance(60 / 3.6, 30 / 3.6))
  expect(1000 - fired[0]).toBeLessThan(300)
})

test('says nothing when riding away from the bend or already slow enough', () => {
  expect(drive(-60 / 3.6, 900, 0)).toEqual([])
  expect(drive(28 / 3.6, 0, 1500, { speed: 28 / 3.6 })).toEqual([])
})

test('warns again on the return trip', () => {
  const alerter = createAlerter([target])
  expect(drive(60 / 3.6, 0, 1500, {}, [target], alerter)).toHaveLength(1)
  const back: number[] = []
  for (let p = 1500, t = 1e6; p > 0; p -= 60 / 3.6, t += 1000) if (alerter(at(p, { heading: 180, time: t })).warn) back.push(p)
  expect(back).toHaveLength(1)
  expect(back[0]).toBeGreaterThan(1000)
})

test('works out direction and speed when the phone reports neither', () => {
  expect(drive(60 / 3.6, 0, 1500, { heading: null, speed: null })).toHaveLength(1)
  expect(createAlerter([target])(at(900, { heading: null, speed: null })).state).toBe('waiting')
})

test('stays quiet on a weak signal and warns earlier on a loose one', () => {
  const alerter = createAlerter([target])
  expect(alerter(at(900, { accuracy: 400 }))).toMatchObject({ state: 'weak', warn: null })
  expect(alerter(at(900, { accuracy: NaN })).state).toBe('weak')
  expect(drive(5, 0, 1000, { accuracy: 80 })[0]).toBeLessThan(drive(5, 0, 1000)[0] - 60)
})

test('ignores a bend off to the side', () => {
  expect(drive(60 / 3.6, 0, 1500, {}, [bend({ lat: 11 + 900 * M, lon: 78 + 950 * M })])).toEqual([])
})

test('does not talk over itself on back to back bends, and warns for the nearest first', () => {
  const near = bend({ id: 'near', lat: 11 + 950 * M, lon: 78 })
  const alerter = createAlerter([target, near])
  expect(alerter(at(800, { time: 0 })).warn?.id).toBe('near')
  expect(alerter(at(816, { time: 1000 })).warn).toBeNull()
  expect(alerter(at(890, { time: 5500 })).warn?.id).toBe(target.id)
})
