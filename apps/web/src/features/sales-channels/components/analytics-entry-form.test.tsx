// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))

vi.mock('@/shared/lib/api', () => ({ api: { get: mocks.get, post: mocks.post } }))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

import { AnalyticsEntryForm } from './analytics-entry-form'
import type { AnalyticsDateRange } from '../sales-channel-analytics'

const roots: Root[] = []
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

beforeEach(() => {
  vi.clearAllMocks()
  mocks.get.mockResolvedValue({
    data: { data: [], pagination: { page: 1, limit: 20, total: 0, totalPages: 0 } },
  })
  mocks.post.mockResolvedValue({ data: { data: { id: 'analytics-1' } } })
})

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
})

describe('AnalyticsEntryForm', () => {
  it('invalidates active-range chart records after saving an entry', async () => {
    const chartKey = ['channel-analytics', 'channel-1', '30d', '2026-07-21', '2026-08-19']
    const entriesKey = ['channel-analytics-entries', 'channel-1']
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    queryClient.setQueryData(chartKey, [])
    queryClient.setQueryData(entriesKey, [])
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    roots.push(root)

    await act(async () => {
      root.render(
        <QueryClientProvider client={queryClient}>
          <AnalyticsEntryForm channelId="channel-1" range={range} onSuccess={() => {}} />
        </QueryClientProvider>,
      )
      await new Promise((resolve) => setTimeout(resolve, 0))
    })

    const saveButton = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Save analytics entry"]',
    )
    if (!saveButton) throw new Error('Inline analytics save button not found')
    await act(async () => {
      saveButton.click()
      await new Promise((resolve) => setTimeout(resolve, 10))
    })

    expect(container.textContent).not.toContain('Log Daily Analytics')
    expect(queryClient.getQueryState(chartKey)?.isInvalidated).toBe(true)
    expect(queryClient.getQueryState(entriesKey)?.isInvalidated).toBe(true)
  })
})

const range: AnalyticsDateRange = {
  preset: '30d',
  startDate: '2026-07-21',
  endDate: '2026-08-19',
}
