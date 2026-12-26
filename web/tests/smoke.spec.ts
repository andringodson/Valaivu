import { expect, test as base } from '@playwright/test'
import { sampleFile } from './fixture'

// Sample data and no outside network, so the tests never depend on the tile server
const test = base.extend<{ data: object | null }>({
  data: [sampleFile(60), { option: true }],
  page: async ({ page, data }, use) => {
    await page.route(/openfreemap\.org/, (r) => r.fulfill({ json: { version: 8, sources: {}, layers: [] } }))
    await page.route('**/data/*', (r) =>
      data && r.request().url().endsWith('bends.json') ? r.fulfill({ json: data }) : r.fulfill({ status: 404 }))
    await use(page)
  },
})

test('filters the ranked list and opens a bend', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('status')).toContainText('60 bends')
  await page.getByLabel('District').selectOption('Sample West')
  await page.getByLabel('Road', { exact: true }).fill('sample 2')
  await expect(page.getByRole('status')).toContainText('10 of 60 bends')
  await page.getByRole('link', { name: 'SAMPLE 2' }).first().click()
  await expect(page).toHaveURL(/\/bend\/w2-n2/)
  await expect(page.getByText('Outside the speed model’s tested range.')).toBeVisible()
  await expect(page.getByText('Check this bend')).toBeVisible()
  await page.getByRole('link', { name: 'Back to the list' }).click()
  await expect(page.getByRole('status')).toContainText('10 of 60 bends')
})

test('pages and sorts', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Next' }).click()
  await expect(page.getByText('Page 2 of 3')).toBeVisible()
  await page.getByRole('button', { name: 'Rank' }).click()
  await expect(page.getByRole('columnheader', { name: 'Rank' })).toHaveAttribute('aria-sort', 'descending')
})

test('never scrolls sideways', async ({ page }) => {
  for (const path of ['/', '/start', '/bend/w1-n1', '/plan', '/ride', '/method']) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0)
  }
})

test.describe('before the pipeline has published', () => {
  test.use({ data: null })
  test('says the data is being prepared', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('heading', { name: 'Data is being prepared' })).toBeVisible()
  })
})

test('plans a budget, keeps it in the link and exports a safe CSV', async ({ page }) => {
  await page.goto('/plan')
  await page.getByLabel('Budget in rupees').fill('300000')
  await expect(page).toHaveURL(/budget=300000/)
  await expect(page.getByText(/^\d+ bends$/)).toBeVisible()
  await page.getByLabel('One chevron sign').fill('5000')
  await expect(page.getByText('Assumption').first()).toBeVisible()
  await page.getByLabel(/Injury and fatal crashes/).fill('10')
  await expect(page.getByText('about 1.8 of those 10 crashes')).toBeVisible()
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download CSV' }).click()])
  const csv = await (await download.createReadStream()).toArray()
  expect(Buffer.concat(csv).toString()).toContain('Rank,Bend id,Road')
  await page.reload()
  await expect(page.getByLabel('Budget in rupees')).toHaveValue('300000')
  await expect(page.getByLabel('One chevron sign')).toHaveValue('5000')
})

test('rider saves a district and runs a labelled simulation', async ({ page }) => {
  await page.goto('/ride')
  await page.getByRole('button', { name: 'Choose a district' }).click()
  await page.getByLabel('District').selectOption('Sample East')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByText('Sample East saved')).toBeVisible()
  await page.getByRole('button', { name: 'Simulated drive' }).click()
  await expect(page.getByText(/^Simulation: a drive along SAMPLE/)).toBeVisible()
  await expect(page.getByText(/Bend in \d/)).toBeVisible({ timeout: 10_000 })
  await page.getByRole('button', { name: 'Stop' }).click()
  await expect(page.getByRole('heading', { name: 'Saved districts' })).toBeVisible()
})

test('opens a bend from anywhere on its row', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('row').nth(1).getByRole('link').click({ trial: true }) // waits for the list to stop moving; a forced click does not
  await page.getByRole('row').nth(1).locator('.col-v_approach').click({ force: true }) // the row's link lies over the cell on purpose
  await expect(page).toHaveURL(/\/bend\/w1-n1/)
})

test('the intro tells the story from the data and leads to the tool', async ({ page }) => {
  await page.goto('/start')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.getByText('one of 60 bends')).toBeAttached()
  await page.getByRole('heading', { name: 'SAMPLE 1, Sample East: ranked first' }).scrollIntoViewIfNeeded()
  await expect(page.getByRole('img', { name: 'advisory speed of 30 km/h' })).toBeAttached()
  await expect(page.getByText('Our crash test did not pass')).toBeAttached()
  await page.getByRole('link', { name: 'Open the bend map' }).click()
  await expect(page.getByRole('heading', { name: 'Which bend to check first' })).toBeVisible()
  await expect(page).toHaveTitle('Valaivu: which bend to fix first')
})

test('a new page opens at its top', async ({ page }) => {
  await page.goto('/start')
  await page.getByRole('link', { name: 'Plan a budget' }).click()
  await expect(page).toHaveTitle('Valaivu: Plan a budget')
  await expect(page.getByLabel('Budget in rupees')).toHaveValue('5000000')
  expect(await page.evaluate(() => scrollY)).toBe(0)
})

test('the intro sliders answer', async ({ page }) => {
  await page.goto('/start')
  const speed = page.getByLabel('Take this bend at')
  await expect(page.getByText('Too fast.')).toBeAttached()
  await speed.fill('30')
  await expect(page.getByText('Within the design limit of 33 km/h.')).toBeVisible()
  await page.getByLabel('You have').fill('500000')
  await expect(page.getByRole('link', { name: 'See the work list and prices' })).toHaveAttribute('href', '/plan?budget=500000')
})

test('steps through the ranking', async ({ page }) => {
  await page.goto('/bend/w1-n1')
  await expect(page.getByRole('button', { name: 'Previous bend' })).toBeDisabled()
  await page.getByRole('button', { name: 'Next bend' }).click()
  await expect(page).toHaveURL(/\/bend\/w2-n2/)
  await expect(page.getByText('2 of 60', { exact: true })).toBeVisible()
})
