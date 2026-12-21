/** Small line drawing of the bend: a straight, a curve through its real change of direction, a straight. */
export function BendShape({ turn, size = 32 }: { turn: number; size?: number }) {
  const angle = (Math.min(turn, 200) * Math.PI) / 180
  const points: [number, number][] = [[0, 10]]
  for (let i = 0; i <= 12; i++) {
    const a = (angle * i) / 12
    points.push([8 - 8 * Math.cos(a), -8 * Math.sin(a)])
  }
  const [x, y] = points.at(-1)!
  points.push([x + 10 * Math.sin(angle), y - 10 * Math.cos(angle)])
  const xs = points.map((p) => p[0]), ys = points.map((p) => p[1])
  const span = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) + 6
  const left = (Math.min(...xs) + Math.max(...xs) - span) / 2, top = (Math.min(...ys) + Math.max(...ys) - span) / 2
  return (
    <svg className="bend-shape" width={size} height={size} viewBox={`${left} ${top} ${span} ${span}`} aria-hidden="true">
      <polyline points={points.join(' ')} fill="none" stroke="currentColor" strokeWidth={span / 10} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
