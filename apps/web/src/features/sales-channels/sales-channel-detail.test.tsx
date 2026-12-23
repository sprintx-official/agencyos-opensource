// @vitest-environment jsdom

import { act, cloneElement, isValidElement, type ReactElement, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ get: vi.fn() }))

vi.mock('@/shared/lib/api', () => ({ api: { get: mocks.get } }))
vi.mock('./components/analytics-entry-form', () => ({
  AnalyticsEntryForm: ({ range }: { range?: { preset: string } }) => (
    <span data-testid="analytics-entry-range">{range?.preset ?? 'missing'}</span>
  ),
}))
vi.mock('recharts', async (importOriginal) => {
  const original = await importOriginal<typeof import('recharts')>()
  return {
    ...original,
    ResponsiveContainer: ({ children }: { children: ReactNode }) =>
      isValidElement(children)
        ? cloneElement(children as ReactElement<{ width: number; height: number }>, {
            width: 700,
            height: 280,
          })
        : null,
  }
})

import SalesChannelDetail from './sales-channel-detail'

const roots: Root[] = []
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

beforeEach(() => {
  vi.clearAllMocks()
  mocks.get.mockImplementation((url: string) => {
    if (url === '/sales-channels/channel-1') {
      return Promise.resolve({ data: { data: channel } })
    }
    if (url === '/sales-channels/channel-1/analytics/summary') {
      return Promise.resolve({ data: { data: summary } })
    }
    if (url === '/sales-channels/channel-1/analytics') {
      return Promise.resolve({ data: { data: [analytics] } })
    }
    throw new Error(`Unexpected GET ${url}`)
  })
})

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
})

describe('SalesChannelDetail analytics ranges', () => {
  it('loads true all-time summary and chart data and shows weighted CTR', async () => {
    const container = await renderDetail()

    expect(container.textContent).toContain('0.85%')
    expect(container.textContent).not.toContain('No data for this period.')
    expect(entryRange(container)).toBe('30d')
    mocks.get.mockClear()

    await clickButton(container, 'All time')

    expect(mocks.get).toHaveBeenCalledWith('/sales-channels/channel-1/analytics/summary', undefined)
    expect(mocks.get).toHaveBeenCalledWith('/sales-channels/channel-1/analytics', undefined)
    expect(container.textContent).toContain('Impressions & Clicks — All Time')
    expect(entryRange(container)).toBe('all')
  })

  it('applies the same custom dates to summary and chart requests', async () => {
    const container = await renderDetail()
    await clickButton(container, 'Custom', false)
    const inputs = container.querySelectorAll<HTMLInputElement>('input[type="date"]')

    changeInput(inputs[0], '2026-01-02')
    changeInput(inputs[1], '2026-03-04')
    mocks.get.mockClear()
    await clickButton(container, 'Apply')

    const config = { params: { startDate: '2026-01-02', endDate: '2026-03-04' } }
    expect(mocks.get).toHaveBeenCalledWith('/sales-channels/channel-1/analytics/summary', config)
    expect(mocks.get).toHaveBeenCalledWith('/sales-channels/channel-1/analytics', config)
    expect(container.textContent).toContain('Jan 2, 2026 – Mar 4, 2026')
    expect(entryRange(container)).toBe('custom')
  })
})

async function renderDetail() {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })

  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={['/sales-channels/channel-1']}>
        <QueryClientProvider client={client}>
          <Routes>
            <Route path="/sales-channels/:id" element={<SalesChannelDetail />} />
          </Routes>
        </QueryClientProvider>
      </MemoryRouter>,
    )
  })
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 20))
  })
  return container
}

function entryRange(container: HTMLElement) {
  return container.querySelector('[data-testid="analytics-entry-range"]')?.textContent
}

async function clickButton(container: HTMLElement, label: string, flush = true) {
  const button = Array.from(container.querySelectorAll('button')).find(
    (candidate) => candidate.textContent === label,
  )
  if (!button) throw new Error(`Button not found: ${label}`)
  await act(async () => {
    button.click()
    if (flush) await new Promise((resolve) => setTimeout(resolve, 0))
  })
}

function changeInput(input: HTMLInputElement | undefined, value: string) {
  if (!input) throw new Error('Date input not found')
  act(() => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
    setter?.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.dispatchEvent(new Event('change', { bubbles: true }))
  })
}

const channel = {
  id: 'channel-1',
  name: 'Dental website',
  type: 'GIG',
  platform: 'FIVERR',
  url: null,
  status: 'ACTIVE',
  isPromoted: false,
  imageUrl: null,
  ownerId: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-08-19T00:00:00.000Z',
  deletedAt: null,
  analytics: [],
}

const summary = {
  totalImpressions: 118,
  totalClicks: 1,
  totalConversions: 0,
  totalSpend: 0,
  days: 1,
}

const analytics = {
  id: 'analytics-older-than-detail-cap',
  channelId: 'channel-1',
  date: '2025-01-01T00:00:00.000Z',
  impressions: 118,
  clicks: 1,
  conversions: 0,
  spend: '0',
  metadata: null,
  createdById: 'user-1',
  createdAt: '2025-01-01T00:00:00.000Z',
  updatedAt: '2025-01-01T00:00:00.000Z',
}
