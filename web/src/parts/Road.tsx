import type { Bend } from '../data'

export const CLASS_NAME = { trunk: 'Trunk', primary: 'Primary', secondary: 'Secondary' } as const

/** Road name beside a kilometre stone, coloured by class the way Indian road stones are. */
export function Road({ bend }: { bend: Pick<Bend, 'road' | 'cls'> }) {
  return (
    <span className="road">
      <span className={`stone ${bend.cls}`} aria-hidden="true" />
      <span>{bend.road ?? 'Unnamed road'}</span>
    </span>
  )
}
