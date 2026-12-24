// Records each scene of the demo video from the live site with Playwright.
// node video/record.mjs PLAYWRIGHT_PACKAGE_JSON [scene,scene]   -> video/out/rec/<scene>.webm and marks.json (seconds to trim from each start)
import { createRequire } from 'module'
import { mkdirSync, writeFileSync, readFileSync, renameSync, existsSync } from 'fs'

const { chromium } = createRequire(process.argv[2])('@playwright/test')
const OUT = new URL('./out/rec/', import.meta.url).pathname.replace(/^\/(\w:)/, '$1')
const SITE = process.env.SITE ?? 'https://valaivu.vercel.app'
const dur = JSON.parse(readFileSync(new URL('./out/voice/durations.json', import.meta.url)))
const size = { width: 1920, height: 1080 }
mkdirSync(OUT, { recursive: true })
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] })
const only = process.argv[3]?.split(',')
const marks = existsSync(`${OUT}marks.json`) ? JSON.parse(readFileSync(`${OUT}marks.json`)) : {}

async function scene(id, prepare, act, extra = 2) {
  if (only && !only.includes(id)) return
  const ctx = await browser.newContext({ viewport: size, recordVideo: { dir: OUT, size }, colorScheme: 'light' })
  const page = await ctx.newPage()
  const t0 = Date.now()
  await prepare(page)
  marks[id] = (Date.now() - t0) / 1000
  const end = Date.now() + (dur[id] + extra) * 1000
  await act(page)
  await page.waitForTimeout(Math.max(0, end - Date.now()))
  const video = page.video()
  await ctx.close()
  renameSync(await video.path(), `${OUT}${id}.webm`)
  console.log(id, 'start', marks[id].toFixed(1))
}

const settle = (p, ms = 5000) => p.waitForLoadState('networkidle').catch(() => {}).then(() => p.waitForTimeout(ms))
const slowScroll = async (p, selector, px, steps = 30) => {
  for (let i = 0; i < steps; i++) { await p.locator(selector).first().evaluate((el, d) => el.scrollBy(0, d), px / steps); await p.waitForTimeout(40) }
}

// 1. The problem: the whole state, every bend Valaivu found.
await scene('problem', (p) => p.goto(SITE).then(() => settle(p, 8000)), async () => {}, 2.5)

// 2. The console: filter, then read the ranked list.
await scene('console', (p) => p.goto(SITE).then(() => settle(p, 8000)), async (p) => {
  await p.waitForTimeout(3000)
  await p.getByLabel('District').selectOption('Namakkal'); await p.waitForTimeout(3500)
  await p.getByLabel('District').selectOption(''); await p.waitForTimeout(2500)
  await p.getByRole('row').nth(1).hover(); await p.waitForTimeout(1500)
})

// 3. The top bend: why it ranks first.
await scene('bend', (p) => p.goto(SITE).then(() => settle(p, 8000)), async (p) => {
  await p.getByRole('row').nth(1).getByRole('link').click(); await p.waitForURL('**/bend/**'); await p.waitForTimeout(9000)
  await slowScroll(p, 'aside, .detail, main', 420)
})

// 4. The budget planner: type ₹50 lakh.
await scene('plan', (p) => p.goto(`${SITE}/plan`).then(() => settle(p, 3000)), async (p) => {
  const input = p.getByLabel('Budget in rupees')
  await input.click(); await input.fill('')
  await input.pressSequentially('5000000', { delay: 180 }); await p.waitForTimeout(4000)
  await p.mouse.wheel(0, 500); await p.waitForTimeout(3000)
})

// 5. The rider page: a simulated drive, cut round the first warning.
if (!only || only.includes('ride')) {
  const ctx = await browser.newContext({ viewport: size, recordVideo: { dir: OUT, size }, colorScheme: 'light' })
  const p = await ctx.newPage()
  const t0 = Date.now()
  await p.goto(`${SITE}/ride`); await settle(p, 2000)
  await p.getByRole('button', { name: 'Choose a district' }).click()
  await p.getByLabel('District').selectOption('Namakkal')
  await p.getByRole('button', { name: 'Save', exact: true }).click()
  await p.getByText('saved.').waitFor({ timeout: 60000 })
  await p.getByRole('button', { name: 'Simulated drive' }).click()
  await p.locator('[data-alert]').waitFor({ timeout: 120000 })
  const alertAt = (Date.now() - t0) / 1000
  marks.ride = Math.max(0, alertAt - 4)
  await p.waitForTimeout((dur.ride + 2 - 4) * 1000)
  const video = p.video(); await ctx.close()
  renameSync(await video.path(), `${OUT}ride.webm`)
  console.log('ride start', marks.ride.toFixed(1))
}

// 6. The method page: tests, passes and failures.
await scene('method', (p) => p.goto(`${SITE}/method`).then(() => settle(p, 3000)), async (p) => {
  await p.waitForTimeout(1500)
  const y = await p.getByRole('heading', { name: 'Validation' }).evaluate((el) => el.getBoundingClientRect().top - 120)
  for (let i = 0; i < 40; i++) { await p.mouse.wheel(0, y / 40); await p.waitForTimeout(30) }
}, 5)

writeFileSync(`${OUT}marks.json`, JSON.stringify(marks, null, 1))
await browser.close()
