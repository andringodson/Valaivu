import type { BaseRecord, CrudFilter, DataProvider } from '@refinedev/core'

export type Bend = {
  id: string
  lat: number
  lon: number
  road: string | null
  cls: 'trunk' | 'primary' | 'secondary'
  district: string | null
  radius_m: number
  length_m: number
  turn_deg: number
  grade_pct: number | null
  v_safe: number
  v_advisory: number
  v_typical: number
  v_approach: number
  posted: number | null
  extrapolated: boolean
  conf: 'A' | 'B' | 'C'
  score: number
  rank: number
}

export type BendFile = { generated_at: string; osm_timestamp: string; count: number; bends: Bend[] }

/** Fetch a pipeline file. Returns null when it has not been published yet. */
export async function fetchData<T>(name: string): Promise<T | null> {
  const res = await fetch(`/data/${name}`)
  if (res.status === 404 || !res.headers.get('content-type')?.includes('json')) return null
  if (!res.ok) throw new Error(`Could not load ${name} (${res.status})`)
  return res.json()
}

let bendFile: Promise<BendFile | null> | undefined

export function loadBends() {
  bendFile ??= fetchData<BendFile>('bends.json').catch((e) => {
    bendFile = undefined // let a retry fetch again
    throw e
  })
  return bendFile
}

export function matches(row: BaseRecord, filters: CrudFilter[] = []) {
  return filters.every((f) => {
    if (!('field' in f) || f.value == null || f.value === '') return true
    const value = row[f.field]
    if (f.operator === 'eq') return value === f.value
    if (f.operator === 'contains') return String(value ?? '').toLowerCase().includes(String(f.value).toLowerCase())
    throw new Error(`Filter ${f.operator} is not supported`)
  })
}

const readOnly = () => Promise.reject(new Error('Valaivu data is read-only'))

/** Refine data provider over the static bends file: filter, sort and page in memory. */
export const dataProvider: DataProvider = {
  getApiUrl: () => '/data',
  getList: async ({ filters, sorters, pagination }) => {
    const rows = ((await loadBends())?.bends ?? []).filter((b) => matches(b, filters)) as BaseRecord[]
    const sort = sorters?.[0]
    if (sort) {
      const dir = sort.order === 'asc' ? 1 : -1
      rows.sort((a, b) => {
        const x = a[sort.field], y = b[sort.field]
        if (x == null || y == null) return x == null ? (y == null ? 0 : 1) : -1 // blanks last either way
        return (x < y ? -1 : x > y ? 1 : 0) * dir
      })
    }
    const { currentPage = 1, pageSize = 25, mode } = pagination ?? {}
    const data = mode === 'off' ? rows : rows.slice((currentPage - 1) * pageSize, currentPage * pageSize)
    return { data: data as never[], total: rows.length }
  },
  getOne: async ({ id }) => {
    const row = (await loadBends())?.bends.find((b) => b.id === id)
    if (!row) throw new Error(`No bend ${id} in this data release`)
    return { data: row as never }
  },
  create: readOnly,
  update: readOnly,
  deleteOne: readOnly,
}
