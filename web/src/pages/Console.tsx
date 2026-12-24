import { useTable, type CrudFilter } from '@refinedev/core'
import { lazy, Suspense, useDeferredValue, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { matches, type Bend, type BendFile } from '../data'
import { BendDetail } from '../parts/BendDetail'
import { BendShape } from '../parts/BendShape'
import { Confidence } from '../parts/Confidence'
import { CLASS_NAME, Road } from '../parts/Road'
import { count, day, number, WithBends } from '../ui'

// The map code is large, so the list does not wait for it
const BendMap = lazy(() => import('../parts/BendMap').then((m) => ({ default: m.BendMap })))

const COLUMNS = [
  ['rank', 'Rank'],
  ['road', 'Road'],
  ['radius_m', 'Radius'],
  ['v_approach', 'Arrives'],
  ['v_advisory', 'Advise'],
  ['conf', 'Grade'],
  ['score', 'Score'],
] as const

const FAST = 25 // km/h over the safe speed; the same gap at which the planner adds rumble strips

export default function Console() {
  return <WithBends>{(file) => <Bends file={file} />}</WithBends>
}

function Bends({ file }: { file: BendFile }) {
  const { id } = useParams()
  const { search } = useLocation()
  const navigate = useNavigate()
  const { result, currentPage, setCurrentPage, pageCount, filters, setFilters, sorters, setSorters } = useTable<Bend>({
    resource: 'bends',
    pagination: { pageSize: 25 },
    sorters: { initial: [{ field: 'rank', order: 'asc' }] },
  })
  const shown = useDeferredValue(filters)
  const onMap = useMemo(() => file.bends.filter((b) => matches(b, shown)), [file, shown])
  const districts = useMemo(() => [...new Set(file.bends.map((b) => b.district))].filter((d) => d != null).sort(), [file])
  const top = useMemo(() => file.bends.reduce((m, b) => Math.max(m, b.score), 1), [file])
  const selected = useMemo(() => file.bends.find((b) => b.id === id), [file, id])

  const [pointed, setPointed] = useState<Bend>()
  const fast = useMemo(() => onMap.filter((b) => b.v_approach - b.v_safe >= FAST).length, [onMap])
  const mapped = useMemo(() => onMap.filter((b) => b.conf === 'A').length, [onMap])

  const ranked = useMemo(() => [...onMap].sort((a, b) => a.rank - b.rank), [onMap])
  const place = ranked.findIndex((b) => b.id === id)
  const step = (by: number) => navigate({ pathname: `/bend/${ranked[place + by].id}`, search })

  const value = (field: string) => (filters.find((f) => 'field' in f && f.field === field)?.value as string | undefined) ?? ''
  const filter = (field: string, v: string, operator: 'eq' | 'contains' = 'eq') => {
    setFilters([{ field, operator, value: v || undefined } as CrudFilter])
    setCurrentPage(1)
  }
  const sort = sorters[0]

  return (
    <div className="console">
      <Suspense fallback={<div className="map-wrap" />}><BendMap bends={onMap} top={top} selected={selected} pointed={id ? undefined : pointed} onSelect={(next) => navigate({ pathname: `/bend/${next}`, search })} /></Suspense>
      <div className="panel">
        {place >= 0 && (
          <nav className="pager stepper" aria-label="Bends in rank order">
            <button disabled={place === 0} onClick={() => step(-1)}>Previous bend</button>
            <span className="num">{number.format(place + 1)} of {number.format(ranked.length)}</span>
            <button disabled={place === ranked.length - 1} onClick={() => step(1)}>Next bend</button>
          </nav>
        )}
        {id && selected && <BendDetail key={id} bend={selected} total={file.count} back={`/${search}`} />}
        {id && !selected && (
          <div className="notice" role="alert">
            <h1>This bend is not in the current data</h1>
            <p>The map may have changed since the link was made.</p>
            <Link className="button" to="/">See all bends</Link>
          </div>
        )}
        {!id && (
          <>
            <header className="mast">
              <h1>Which bend to check first</h1>
              <p role="status">
                {onMap.length === file.count ? count(file.count, 'bend') : `${number.format(onMap.length)} of ${count(file.count, 'bend')}`} on Tamil Nadu’s trunk, primary and secondary roads, from OpenStreetMap as of {day(file.osm_timestamp)}
              </p>
              <dl className="num">
                <div><dt>arrive {FAST}+ km/h over the safe speed (modelled)</dt><dd>{number.format(fast)}</dd></div>
                <div><dt>mapped well enough to trust (grade A)</dt><dd>{number.format(mapped)}</dd></div>
              </dl>
              <Link to="/start">New here? See how it works</Link>
            </header>
            <form className="filters" role="search" onSubmit={(e) => e.preventDefault()}>
              <label className="field">Road
                <input type="search" value={value('road')} placeholder="Name or number" enterKeyHint="search" onChange={(e) => filter('road', e.target.value, 'contains')} />
              </label>
              <label className="field">District
                <select value={value('district')} onChange={(e) => filter('district', e.target.value)}>
                  <option value="">All</option>
                  {districts.map((d) => <option key={d}>{d}</option>)}
                </select>
              </label>
              <label className="field">Road class
                <select value={value('cls')} onChange={(e) => filter('cls', e.target.value)}>
                  <option value="">All</option>
                  {Object.entries(CLASS_NAME).map(([k, name]) => <option key={k} value={k}>{name}</option>)}
                </select>
              </label>
              <label className="field">Confidence
                <select value={value('conf')} onChange={(e) => filter('conf', e.target.value)}>
                  <option value="">All</option>
                  <option value="A">A, well mapped</option>
                  <option value="B">B, usable</option>
                  <option value="C">C, needs a site check</option>
                </select>
              </label>
              {filters.some((f) => f.value) && <button type="button" onClick={() => { setFilters([], 'replace'); setCurrentPage(1) }}>Clear filters</button>}
            </form>
            {result.total === 0 ? (
              <div className="notice">
                <p>No bend matches these filters.</p>
                <button onClick={() => { setFilters([], 'replace'); setCurrentPage(1) }}>Clear filters</button>
              </div>
            ) : (
              <>
                <table className="bends num">
                  <caption className="sr">Bends, 25 to a page. Speeds are in km/h and radius in metres.</caption>
                  <thead>
                    <tr>
                      {COLUMNS.map(([field, label]) => (
                        <th key={field} scope="col" className={`col-${field}`} aria-sort={sort?.field === field ? (sort.order === 'asc' ? 'ascending' : 'descending') : undefined}>
                          <button onClick={() => setSorters([{ field, order: sort?.field === field && sort.order === 'asc' ? 'desc' : 'asc' }])}>
                            {label}{sort?.field === field && <span aria-hidden="true">{sort.order === 'asc' ? '↑' : '↓'}</span>}
                          </button>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {result.data.map((b) => (
                      <tr key={b.id} onMouseEnter={() => setPointed(b)} onMouseLeave={() => setPointed(undefined)}>
                        <td className="col-rank">{number.format(b.rank)}</td>
                        <td className="col-road">
                          <BendShape turn={b.turn_deg} />
                          <div>
                            <Link to={{ pathname: `/bend/${b.id}`, search }}><Road bend={b} /></Link>
                            <span className="muted small">{b.district ?? 'District not known'}</span>
                          </div>
                        </td>
                        <td className="col-radius_m">{number.format(b.radius_m)}</td>
                        <td className="col-v_approach">{b.v_approach}</td>
                        <td className="col-v_advisory"><b className="plate">{b.v_advisory}</b></td>
                        <td className="col-conf"><Confidence grade={b.conf} /></td>
                        <td className="col-score">{b.score}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <nav className="pager" aria-label="Pages">
                  <button disabled={currentPage <= 1} onClick={() => setCurrentPage(currentPage - 1)}>Previous</button>
                  <span className="num">Page {number.format(currentPage)} of {number.format(pageCount)}</span>
                  <button disabled={currentPage >= pageCount} onClick={() => setCurrentPage(currentPage + 1)}>Next</button>
                </nav>
              </>
            )}
          </>
        )}
      </div>
    </div>
  )
}
