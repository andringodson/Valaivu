import { GeoJSONSource, LngLatBounds, Map, NavigationControl, setWorkerUrl } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import 'maplibre-gl/dist/maplibre-gl.css'
import type { FeatureCollection } from 'geojson'
import { useEffect, useRef, useState } from 'react'
import type { Bend } from '../data'

// Bundled worker: MapLibre otherwise looks for it next to its own file, which the bundle renames
setWorkerUrl(workerUrl)

const TILES = 'https://tiles.openfreemap.org/styles/'

const toGeoJson = (bends: Bend[]): FeatureCollection => ({
  type: 'FeatureCollection',
  features: bends.map((b) => ({
    type: 'Feature', geometry: { type: 'Point', coordinates: [b.lon, b.lat] }, properties: { id: b.id, score: b.score },
  })),
})

type Props = { bends: Bend[]; selected?: Bend; onSelect: (id: string) => void }

export function BendMap({ bends, selected, onSelect }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const [map, setMap] = useState<Map>()
  const [failed, setFailed] = useState(false)
  const select = useRef(onSelect)
  useEffect(() => { select.current = onSelect })

  useEffect(() => {
    const dark = matchMedia('(prefers-color-scheme: dark)').matches
    let m: Map
    try {
      m = new Map({
        container: box.current!,
        style: TILES + (dark ? 'dark' : 'positron'),
        bounds: [[76.2, 8.0], [80.4, 13.6]],
        cooperativeGestures: matchMedia('(pointer: coarse)').matches,
        attributionControl: { compact: true },
      })
    } catch {
      setFailed(true) // no WebGL: the table still works
      return
    }
    m.addControl(new NavigationControl({ showCompass: false }))
    m.on('load', () => {
      m.addSource('bends', { type: 'geojson', data: toGeoJson([]) })
      m.addLayer({
        id: 'bends', type: 'circle', source: 'bends',
        layout: { 'circle-sort-key': ['get', 'score'] },
        paint: {
          'circle-color': ['interpolate', ['linear'], ['get', 'score'], ...(dark ? [0, '#6b3a1e', 50, '#d9742f', 100, '#ffd9a8'] : [0, '#f0b98a', 50, '#d2601f', 100, '#6e1f06'])] as never,
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 6, ['+', 1, ['/', ['get', 'score'], 40]], 14, ['+', 5, ['/', ['get', 'score'], 12]]],
          'circle-stroke-color': dark ? '#12181a' : '#ffffff',
          'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 8, 0, 12, 1.5],
        },
      })
      m.addSource('selected', { type: 'geojson', data: toGeoJson([]) })
      m.addLayer({
        id: 'selected', type: 'circle', source: 'selected',
        paint: { 'circle-radius': 16, 'circle-color': 'rgba(0,0,0,0)', 'circle-stroke-width': 4, 'circle-stroke-color': dark ? '#6fcabd' : '#0b5c56' },
      })
      m.on('mouseenter', 'bends', () => { m.getCanvas().style.cursor = 'pointer' })
      m.on('mouseleave', 'bends', () => { m.getCanvas().style.cursor = '' })
      setMap(m)
    })
    m.on('click', (e) => {
      if (!m.getLayer('bends')) return
      const { x, y } = e.point // a finger is wider than a dot
      const hits = m.queryRenderedFeatures([[x - 8, y - 8], [x + 8, y + 8]], { layers: ['bends'] })
      const top = hits.sort((a, b) => b.properties.score - a.properties.score)[0]
      if (top) select.current(top.properties.id)
    })
    return () => m.remove()
  }, [])

  useEffect(() => {
    if (!map) return
    map.getSource<GeoJSONSource>('bends')!.setData(toGeoJson(bends))
    if (!bends.length) return
    const bounds = new LngLatBounds()
    for (const b of bends) bounds.extend([b.lon, b.lat])
    map.fitBounds(bounds, { padding: 40, maxZoom: 13, duration: 0 })
  }, [map, bends])

  useEffect(() => {
    if (!map) return
    map.getSource<GeoJSONSource>('selected')!.setData(toGeoJson(selected ? [selected] : []))
    if (selected) map.easeTo({ center: [selected.lon, selected.lat], zoom: Math.max(map.getZoom(), 14), duration: 600 })
  }, [map, selected])

  if (failed) return <p className="map-note">This browser cannot draw the map. The list has every bend.</p>
  return (
    <div className="map-wrap">
      <div ref={box} className="map" role="region" aria-label="Map of bends. The list holds the same bends." />
      <div className="legend small"><span>Lower score</span><i /><span>Higher</span></div>
    </div>
  )
}
