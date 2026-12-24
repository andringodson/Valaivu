import { Refine } from '@refinedev/core'
import routerProvider from '@refinedev/react-router'
import { lazy, StrictMode, Suspense, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Link, NavLink, Outlet, Route, Routes, useLocation, useNavigationType } from 'react-router'
import { dataProvider, loadBends } from './data'
import './styles.css'
import './console.css'
import './plan.css'
import './ride.css'

// Ask for the data now, not after the page's own code has arrived
if (/^\/($|bend\/|start|plan)/.test(location.pathname)) loadBends().catch(() => {}) // the page reports a failure itself

const Console = lazy(() => import('./pages/Console'))
const Start = lazy(() => import('./pages/Start'))
const Plan = lazy(() => import('./pages/Plan'))
const Ride = lazy(() => import('./pages/Ride'))
const Method = lazy(() => import('./pages/Method'))

const TITLES: Record<string, string> = { start: 'Fix the bend before the deaths are counted', plan: 'Plan a budget', ride: 'Bend warnings for riders', method: 'How bends are ranked' }

function Layout() {
  const { pathname } = useLocation()
  const how = useNavigationType()
  useEffect(() => {
    document.title = `Valaivu: ${TITLES[pathname.split('/')[1]] ?? 'which bend to fix first'}`
    if (how === 'POP') return // Back returns to where the reader was
    window.scrollTo(0, 0)
    document.querySelector('.panel')?.scrollTo(0, 0)
  }, [pathname, how])
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header className="top">
        <Link className="brand" to="/">Valaivu <span lang="ta">வளைவு</span></Link>
        <nav className="nav" aria-label="Main">
          <NavLink to="/start">Intro</NavLink>
          <NavLink to="/" end>Bends</NavLink>
          <NavLink to="/plan?budget=5000000">Budget</NavLink>
          <NavLink to="/ride">Ride</NavLink>
          <NavLink to="/method">Method</NavLink>
        </nav>
      </header>
      <main id="main" tabIndex={-1}>
        <Suspense fallback={<p className="page" role="status">Loading…</p>}><Outlet /></Suspense>
      </main>
    </>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <Refine
        dataProvider={dataProvider}
        routerProvider={routerProvider}
        resources={[{ name: 'bends', list: '/', show: '/bend/:id' }]}
        options={{ disableTelemetry: true, syncWithLocation: true }}
      >
        <Routes>
          <Route element={<Layout />}>
            <Route element={<Console />}>
              <Route index element={null} />
              <Route path="bend/:id" element={null} />
            </Route>
            <Route path="start" element={<Start />} />
            <Route path="plan" element={<Plan />} />
            <Route path="ride" element={<Ride />} />
            <Route path="method" element={<Method />} />
            <Route path="*" element={<div className="page"><h1>Page not found</h1><p><Link to="/">Go to the bend list</Link></p></div>} />
          </Route>
        </Routes>
      </Refine>
    </BrowserRouter>
  </StrictMode>,
)
