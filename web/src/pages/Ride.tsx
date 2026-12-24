import { useEffect, useState } from 'react'
import { createAlerter, type Fix, type Status } from '../alerts'
import { loadBends, type Bend } from '../data'
import { demoRoute, simulate } from '../sim'
import { number } from '../ui'

const CACHE = 'valaivu-rider'
const key = (district: string) => `/rider/${encodeURIComponent(district)}.json`
const LANG_KEY = 'valaivu-lang'
type Lang = 'en' | 'ta'

export const TEXT = {
  en: (v: number) => `Bend ahead. Slow to ${v}.`,
  ta: (v: number) => `முன்னால் வளைவு. வேகம் ${v} கி.மீ.`,
}

let audio: AudioContext | undefined
/** Two short tones. Also unlocks sound on phones, so call it first from a tap. */
function chime() {
  audio ??= new AudioContext()
  void audio.resume()
  for (const [i, f] of [880, 660].entries()) {
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * 0.22
    o.frequency.value = f
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.4, t + 0.02)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2)
    o.connect(g).connect(audio.destination)
    o.start(t)
    o.stop(t + 0.21)
  }
}

/** The phone's own Tamil voice sounds better than the eSpeak clips; most Android phones have one offline. */
const tamilVoice = () => speechSynthesis?.getVoices().find((v) => v.lang.replace('_', '-').startsWith('ta') && v.localService)

const speak = (lang: Lang, advisory: number) => {
  chime()
  const voice = lang === 'ta' ? tamilVoice() : undefined
  setTimeout(() => {
    if (voice) {
      const say = new SpeechSynthesisUtterance(TEXT.ta(advisory).replace('கி.மீ.', 'கிலோமீட்டர்'))
      say.voice = voice
      say.lang = voice.lang
      speechSynthesis.speak(say)
    } else if (advisory % 5 === 0 && advisory >= 10 && advisory <= 120) {
      void new Audio(`/voice/${lang}-${advisory}.mp3`).play().catch(() => {})
    }
  }, 500)
}

async function savedDistricts() {
  if (!('caches' in window)) return []
  const keys = await (await caches.open(CACHE)).keys()
  return keys.flatMap((r) => /^\/rider\/(.+)\.json$/.exec(new URL(r.url).pathname)?.[1] ?? []).map(decodeURIComponent)
}

async function saveDistrict(district: string, lang: Lang) {
  const file = await loadBends()
  const bends = file?.bends.filter((b) => b.district === district) ?? []
  const cache = await caches.open(CACHE)
  // This page and everything it loaded, so it opens with no signal
  const files = performance.getEntriesByType('resource').map((e) => e.name).filter((u) => u.startsWith(location.origin) && !u.includes('/data/'))
  const clips = [...new Set(bends.map((b) => b.v_advisory))].filter((v) => v >= 10 && v <= 120).map((v) => `/voice/${lang}-${v}.mp3`)
  await cache.addAll(['/ride', ...new Set([...files, ...clips])])
  await cache.put(key(district), new Response(JSON.stringify(bends), { headers: { 'content-type': 'application/json' } }))
  await navigator.serviceWorker?.register('/sw.js')
  await navigator.storage?.persist?.()
}

export default function Ride() {
  const [saved, setSaved] = useState<string[]>([])
  const [districts, setDistricts] = useState<string[] | null>(null)
  const [pick, setPick] = useState('')
  const [busy, setBusy] = useState('')
  const [lang, setLang] = useState<Lang>(() => (localStorage.getItem(LANG_KEY) as Lang) ?? 'en')
  const [ride, setRide] = useState<{ district: string; bends: Bend[]; sim: boolean } | null>(null)

  useEffect(() => { void savedDistricts().then(setSaved) }, [])
  useEffect(() => { localStorage.setItem(LANG_KEY, lang) }, [lang])

  const listDistricts = async () => {
    setBusy('Loading districts…')
    try {
      const file = await loadBends()
      setDistricts(file ? [...new Set(file.bends.map((b) => b.district))].filter((d) => d != null).sort() : [])
      setBusy('')
    } catch {
      setBusy('Could not load the district list. Check your connection and try again.')
    }
  }
  const save = async () => {
    setBusy(`Saving ${pick}…`)
    try {
      await saveDistrict(pick, lang)
      setSaved(await savedDistricts())
      setBusy(`${pick} saved. It now works without a signal.`)
    } catch {
      setBusy('Saving failed. Check your connection and storage space, then try again.')
    }
  }
  const start = async (district: string, sim: boolean) => {
    chime()
    const res = await caches.match(key(district))
    if (res) return setRide({ district, bends: await res.json(), sim })
    setBusy(`${district} is no longer saved on this phone. Save it again.`)
    setSaved(await savedDistricts())
  }
  const remove = async (district: string) => {
    await (await caches.open(CACHE)).delete(key(district))
    setSaved(await savedDistricts())
  }

  if (ride) return <Riding {...ride} lang={lang} onStop={() => setRide(null)} />

  return (
    <div className="page ride">
      <header className="prose">
        <h1>Bend warnings for riders</h1>
        <p>Valaivu sounds a warning and says the advisory speed before sharp bends. Your location stays on this phone and is never sent anywhere.</p>
      </header>
      <p className="flag"><b>This is an aid, not a guarantee.</b> Watch the road and the signs. Mount the phone before you set off and never handle it while riding.</p>

      <section className="ride-step">
        <h2>Warning language</h2>
        <div className="toggle" role="radiogroup" aria-label="Warning language">
          {(['en', 'ta'] as const).map((l) => (
            <label key={l}><input type="radio" name="lang" checked={lang === l} onChange={() => setLang(l)} /><span lang={l}>{l === 'en' ? 'English' : 'தமிழ்'}</span></label>
          ))}
        </div>
        <button onClick={() => speak(lang, 40)}>Play a test warning</button>
      </section>

      <section className="ride-step">
        <h2>Saved districts</h2>
        {saved.length === 0 && <p className="muted">None yet. Save the district you will ride in while you have a signal.</p>}
        <ul className="saved">
          {saved.map((d) => (
            <li key={d}>
              <b>{d}</b>
              <div className="row">
                <button className="primary" onClick={() => start(d, false)}>Start riding</button>
                <button onClick={() => start(d, true)}>Simulated drive</button>
                <button onClick={() => remove(d)} aria-label={`Remove ${d}`}>Remove</button>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="ride-step">
        <h2>Save a district for offline use</h2>
        {districts == null ? (
          <button onClick={listDistricts}>Choose a district</button>
        ) : districts.length === 0 ? (
          <p>Bend data is being prepared. Districts appear here once it is published.</p>
        ) : (
          <div className="row">
            <label className="field grow">District
              <select value={pick} onChange={(e) => setPick(e.target.value)}>
                <option value="" disabled>Choose…</option>
                {districts.map((d) => <option key={d}>{d}</option>)}
              </select>
            </label>
            <button className="primary" disabled={!pick || !!busy.startsWith('Saving')} onClick={save}>Save</button>
          </div>
        )}
        <p role="status" className="muted">{busy}</p>
      </section>
    </div>
  )
}

function Riding({ district, bends, sim, lang, onStop }: { district: string; bends: Bend[]; sim: boolean; lang: Lang; onStop: () => void }) {
  const [status, setStatus] = useState<Status>({ state: 'waiting', kmh: null, next: null, warn: null })
  const [error, setError] = useState('')
  const [last, setLast] = useState<Bend | null>(null)
  const [route] = useState(() => (sim ? demoRoute(bends) : null))

  useEffect(() => {
    const alerter = createAlerter(bends)
    const onFix = (fix: Fix) => {
      const s = alerter(fix)
      setStatus(s)
      if (s.warn) {
        setLast(s.warn)
        speak(lang, s.warn.v_advisory)
      }
    }
    let lock: WakeLockSentinel | undefined
    void navigator.wakeLock?.request('screen').then((l) => (lock = l), () => {})
    let stop: () => void
    if (sim) {
      const fixes = simulate(route?.path ?? [])
      const timer = setInterval(() => {
        const next = fixes.next()
        if (next.done) clearInterval(timer)
        else onFix({ ...next.value, time: Date.now() })
      }, 1000)
      stop = () => clearInterval(timer)
    } else {
      const id = navigator.geolocation.watchPosition(
        ({ coords: c, timestamp }) => onFix({ lat: c.latitude, lon: c.longitude, accuracy: c.accuracy, speed: c.speed, heading: c.heading, time: timestamp }),
        (e) => setError(e.code === e.PERMISSION_DENIED ? 'Location is blocked. Allow it for this site in your browser settings.' : 'No GPS fix yet. Move to open sky.'),
        { enableHighAccuracy: true, maximumAge: 0 },
      )
      stop = () => navigator.geolocation.clearWatch(id)
    }
    return () => { stop(); void lock?.release() }
  }, [bends, sim, lang])

  const next = status.next
  return (
    <div className="riding" data-alert={last && next?.bend.id === last.id ? '' : undefined}>
      {sim && <p className="sim-banner">Simulation: {route ? `a drive along ${route.road}, straight from bend to bend` : 'this district has no road with two or more bends'}. Not your location.</p>}
      <p className="muted">{district}, {number.format(bends.length)} bends</p>
      <div className="gauge" aria-live="off">
        <span className="num">{status.kmh == null ? '–' : Math.round(status.kmh)}</span> km/h
      </div>
      {next ? (
        <div className="next">
          <p>Bend in <b className="num">{number.format(Math.round(next.distance / 10) * 10)} m</b></p>
          <p className="big-plate num" aria-label={`Advisory speed ${next.bend.v_advisory} kilometres per hour`}>{next.bend.v_advisory}</p>
          <p lang={lang}>{TEXT[lang](next.bend.v_advisory)}</p>
        </div>
      ) : (
        <p className="next muted">{{ waiting: 'Waiting for movement to tell direction…', weak: 'GPS signal too weak to warn. Warnings resume when it improves.', clear: 'No bend ahead within 1 km.', ahead: '' }[status.state]}</p>
      )}
      <p role="alert" className="sr">{last ? TEXT[lang](last.v_advisory) : ''}</p>
      {error && <p className="flag" role="alert">{error}</p>}
      <button className="stop" onClick={onStop}>Stop</button>
    </div>
  )
}
