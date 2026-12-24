import { useQuery } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { loadBends, type BendFile } from './data'

export const number = new Intl.NumberFormat('en-IN')
/** '1 bend', '2 bends', '1,204 bends' */
export const count = (n: number, word: string) => `${number.format(n)} ${word}${n === 1 ? '' : 's'}`
export const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })
export const day = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })

export const useBends = () => useQuery({ queryKey: ['bends'], queryFn: loadBends, staleTime: Infinity, retry: 1 })

/** Renders children only when the published bend data is loaded; otherwise says plainly what is going on. */
export function WithBends({ children }: { children: (file: BendFile) => ReactNode }) {
  const { data, isPending, error, refetch } = useBends()
  if (isPending) return <p className="page" role="status">Loading bends…</p>
  if (error)
    return (
      <div className="page">
        <div className="notice" role="alert">
          <h1>The bend data did not load</h1>
          <p>Check your connection and try again.</p>
          <button onClick={() => refetch()}>Try again</button>
        </div>
      </div>
    )
  if (!data?.bends.length)
    return (
      <div className="page">
        <div className="notice">
          <h1>Data is being prepared</h1>
          <p className="prose">
            No bends have been published yet. This page fills in when the first ranking from OpenStreetMap and Copernicus data
            is ready. Nothing is shown until then, so that no sample is mistaken for a real place.
          </p>
        </div>
      </div>
    )
  return children(data)
}
