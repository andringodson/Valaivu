import { GeoJSONSource, LngLatBounds, Map, NavigationControl, Popup, setWorkerUrl } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import 'maplibre-gl/dist/maplibre-gl.css'
import type { FeatureCollection, Point } from 'geojson'
import { useEffect, useRef, useState } from 'react'
import type { Bend } from '../data'

// Bundled worker: MapLibre otherwise looks for it next to its own file, which the bundle renames
setWorkerUrl(workerUrl)

const TILES = 'https://tiles.openfreemap.org/styles/'

const STATE: [[number, number], [number, number]] = [[76.2, 8.0], [80.4, 13.6]]

const toGeoJson = (bends: Bend[]): FeatureCollection => ({
  type: 'FeatureCollection',
  features: bends.map((b) => ({
    type: 'Feature', geometry: { type: 'Point', coordinates: [b.lon, b.lat] }, properties: { id: b.id, score: b.score, label: `${b.road ?? 'Unnamed road'}: arrives ${b.v_approach}, advise ${b.v_advisory} km/h` },
  })),
})

type Props = {
  bends: Bend[]
  top: number
  selected?: Bend
  /** Ringed without moving the map, while its row is pointed at. */
  pointed?: Bend
  /** A picked set, shown bright while the rest fade. */
  chosen?: Bend[]
  onSelect?: (id: string) => void
  /** A picture that follows the page: no dragging or zooming, and it returns to the whole state when nothing is selected. */
  still?: boolean
}

export function BendMap({ bends, top, selected, pointed, chosen, onSelect, still = false }: Props) {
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
        bounds: STATE,
        interactive: !still,
        cooperativeGestures: !still &&  matchMedia('(pointer: coarse)').matches,
        attributionControl: { compact: true },
      })
    } catch {
      setFailed(true) // no WebGL: the table still works
      return
    }
    if (!still) m.addControl(new NavigationControl({ showCompass: false }))
    m.on('load', () => {
      m.addSource('bends', { type: 'geojson', data: toGeoJson([]) })
      m.addLayer({
        id: 'bends', type: 'circle', source: 'bends',
        layout: { 'circle-sort-key': ['get', 'score'] },
        paint: {
          // Spread the colours over the scores this release actually has
          'circle-color': ['interpolate', ['linear'], ['get', 'score'], ...(dark ? [0, '#6b3a1e', top / 2, '#d9742f', top, '#ffd9a8'] : [0, '#f0b98a', top / 2, '#d2601f', top, '#6e1f06'])] as never,
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 6, ['+', 0.8, ['/', ['get', 'score'], 60]], 14, ['+', 5, ['/', ['get', 'score'], 12]]],
          'circle-stroke-color': dark ? '#12181a' : '#ffffff',
          'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 8, 0, 12, 1.5],
        },
      })
      m.addSource('selected', { type: 'geojson', data: toGeoJson([]) })
      m.addLayer({
        id: 'selected', type: 'circle', source: 'selected',
        paint: { 'circle-radius': 16, 'circle-color': 'rgba(0,0,0,0)', 'circle-stroke-width': 4, 'circle-stroke-color': dark ? '#6fcabd' : '#0b5c56' },
      })
      m.addSource('chosen', { type: 'geojson', data: toGeoJson([]) })
      m.addLayer({
        id: 'chosen', type: 'circle', source: 'chosen',
        paint: { 'circle-radius': 6, 'circle-color': '#f5c518', 'circle-stroke-width': 2, 'circle-stroke-color': '#17211f' },
      })
      if (!still) {
        const tip = new Popup({ closeButton: false, closeOnClick: false, offset: 10 })
        m.on('mousemove', 'bends', (e) => {
          m.getCanvas().style.cursor = 'pointer'
          const dot = e.features![0]
          tip.setLngLat((dot.geometry as Point).coordinates as [number, number]).setText(dot.properties.label).addTo(m)
        })
        m.on('mouseleave', 'bends', () => { m.getCanvas().style.cursor = ''; tip.remove() })
      }
      // Credits stay one tap away instead of covering the map on a phone
      m.getContainer().querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show')
      setMap(m)
    })
    m.on('click', (e) => {
      if (!m.getLayer('bends')) return
      const { x, y } = e.point // a finger is wider than a dot
      const hits = m.queryRenderedFeatures([[x - 8, y - 8], [x + 8, y + 8]], { layers: ['bends'] })
      const top = hits.sort((a, b) => b.properties.score - a.properties.score)[0]
      if (top) select.current?.(top.properties.id)
    })
    return () => m.remove()
  }, [still])

  useEffect(() => {
    if (!map) return
    map.getSource<GeoJSONSource>('bends')!.setData(toGeoJson(bends))
    if (!bends.length) return
    map.resize() // the panel beside it may have changed the map's size since it loaded
    const bounds = new LngLatBounds()
    for (const b of bends) bounds.extend([b.lon, b.lat])
    map.fitBounds(bounds, { padding: 40, maxZoom: 13, duration: 0 })
  }, [map, bends])

  useEffect(() => {
    if (!map) return
    if (selected) map.flyTo({ center: [selected.lon, selected.lat], zoom: Math.max(map.getZoom(), still ? 15 : 14), duration: still ? 2000 : 1200 })
    else if (still) map.fitBounds(STATE, { padding: 20, duration: 1200 })
  }, [map, selected, still])

  useEffect(() => {
    const ringed = pointed ?? selected
    map?.getSource<GeoJSONSource>('selected')!.setData(toGeoJson(ringed ? [ringed] : []))
  }, [map, selected, pointed])

  useEffect(() => {
    if (!map) return
    map.getSource<GeoJSONSource>('chosen')!.setData(toGeoJson(chosen ?? []))
    map.setPaintProperty('bends', 'circle-opacity', chosen ? 0.25 : 1)
  }, [map, chosen])

  if (failed) return <p className="map-note">This browser cannot draw the map. The list has every bend.</p>
  return (
    <div className="map-wrap">
      <div ref={box} className="map" role="region" aria-label={still ? 'Map of bends that follows the text' : 'Map of bends. The list holds the same bends.'} />
      <div className="legend small"><span>Lower score</span><i /><span>Higher</span></div>
    </div>
  )
}
