import { beforeAll, expect, test, vi } from 'vitest'
import { sampleFile } from '../tests/fixture'
import { dataProvider, fetchData } from './data'

const json = (body: unknown) => new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } })
beforeAll(() => { vi.stubGlobal('fetch', vi.fn(async () => json(sampleFile(60)))) })

const list = (params: object) => dataProvider.getList({ resource: 'bends', ...params })

test('filters, sorts and pages', async () => {
  const { data, total } = await list({
    filters: [{ field: 'district', operator: 'eq', value: 'Sample East' }, { field: 'road', operator: 'contains', value: 'sample 1' }],
    sorters: [{ field: 'rank', order: 'desc' }],
    pagination: { currentPage: 1, pageSize: 5 },
  })
  expect(total).toBe(10)
  expect(data.map((b) => b.rank)).toEqual([55, 49, 43, 37, 31])
})

test('keeps missing values last in both directions', async () => {
  for (const order of ['asc', 'desc']) {
    const { data } = await list({ sorters: [{ field: 'road', order }], pagination: { mode: 'off' } })
    expect(data.at(-1)!.road).toBeNull()
    expect(data[0].road).not.toBeNull()
  }
})

test('refuses writes and unknown ids', async () => {
  await expect(dataProvider.create({ resource: 'bends', variables: {} })).rejects.toThrow('read-only')
  await expect(dataProvider.getOne({ resource: 'bends', id: 'nope' })).rejects.toThrow('No bend')
})

test('treats a missing file, or the app page served in its place, as not published', async () => {
  vi.mocked(fetch).mockResolvedValueOnce(new Response('', { status: 404 }))
  expect(await fetchData('bends.json')).toBeNull()
  vi.mocked(fetch).mockResolvedValueOnce(new Response('<!doctype html>', { headers: { 'content-type': 'text/html' } }))
  expect(await fetchData('bends.json')).toBeNull()
})
