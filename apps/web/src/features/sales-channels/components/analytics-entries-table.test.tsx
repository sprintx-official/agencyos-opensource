// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useAuthStore } from '@/shared/lib/auth'
import type { AnalyticsDateRange } from '../sales-channel-analytics'

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  patch: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}))

vi.mock('@/shared/lib/api', () => ({
  api: { get: mocks.get, post: mocks.post, patch: mocks.patch },
}))
vi.mock('sonner', () => ({
  toast: { success: mocks.toastSuccess, error: mocks.toastError },
}))

import { AnalyticsEntriesTable } from './analytics-entries-table'

const roots: Root[] = []
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

beforeEach(() => {
  vi.clearAllMocks()
  useAuthStore.setState({ user: null })
  mocks.get.mockImplementation((_url: string, config: { params: { page: number } }) =>
    Promise.resolve({
      data: {
        data: [entry],
        pagination: {
          page: config.params.page,
          limit: 20,
          total: 41,
          totalPages: 3,
        },
      },
    }),
  )
  mocks.post.mockResolvedValue({ data: { data: entry } })
  mocks.patch.mockResolvedValue({ data: { data: entry } })
})

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
  useAuthStore.setState({ user: null })
})

describe('AnalyticsEntriesTable', () => {
  it('loads and labels entries with the selected range', async () => {
    const { container } = await renderTable(last7Days)

    expect(mocks.get).toHaveBeenCalledWith('/sales-channels/channel-1/analytics/entries', {
      params: {
        startDate: '2026-08-13',
        endDate: '2026-08-19',
        page: 1,
        limit: 20,
      },
    })
    expect(container.textContent).toContain('Analytics Entries — Last 7 Days')
    expect(container.textContent).toContain('1.20%')
    expect(container.textContent).toContain('Showing 1–20 of 41')
    expect(container.textContent).toContain('$10.50')
  })

  it('creates analytics from a fixed-width draft row inside the table', async () => {
    const { container } = await renderTable(last7Days)
    const draftRow = container.querySelector<HTMLElement>('[data-row="new-analytics"]')
    const dateInput = draftRow?.querySelector<HTMLInputElement>('input[type="date"]') ?? null
    const impressionsInput =
      draftRow?.querySelector<HTMLInputElement>('[name="impressions"]') ?? null
    const clicksInput = draftRow?.querySelector<HTMLInputElement>('[name="clicks"]') ?? null

    changeInput(dateInput, '2026-08-20')
    changeInput(impressionsInput, '600')
    changeInput(clicksInput, '5')
    await clickButton(container, 'Save analytics entry', true)

    expect(mocks.post).toHaveBeenCalledWith('/sales-channels/analytics', {
      channelId: 'channel-1',
      date: '2026-08-20',
      impressions: 600,
      clicks: 5,
    })
    expect(mocks.toastSuccess).toHaveBeenCalledWith('Analytics entry saved')
    expect(draftRow?.querySelector<HTMLInputElement>('[name="impressions"]')?.value).toBe('')
  })

  it('clears the inline draft without creating an entry', async () => {
    const { container } = await renderTable(last7Days)
    const draftRow = container.querySelector<HTMLElement>('[data-row="new-analytics"]')
    const clicksInput = draftRow?.querySelector<HTMLInputElement>('[name="clicks"]') ?? null

    changeInput(clicksInput, '5')
    await clickButton(container, 'Clear analytics entry', true)

    expect(clicksInput?.value).toBe('')
    expect(mocks.post).not.toHaveBeenCalled()
  })

  it('paginates and resets to page one when the selected range changes', async () => {
    const view = await renderTable(last7Days)

    await clickButton(view.container, 'Next')
    expect(lastGetParams()).toMatchObject({ page: 2 })

    await view.rerender(allTime)
    expect(lastGetParams()).toEqual({ page: 1, limit: 20 })
    expect(view.container.textContent).toContain('Analytics Entries — All Time')
  })

  it('saves a count edit and invalidates every analytics view', async () => {
    const { container, queryClient } = await renderTable(last7Days)
    const keys = [
      ['channel-analytics-entries', 'channel-1'],
      ['channel-analytics', 'channel-1'],
      ['channel-analytics-summary', 'channel-1'],
      ['sales-channel', 'channel-1'],
    ]
    for (const key of keys) queryClient.setQueryData(key, {})

    const clicksCell = container.querySelector<HTMLElement>('[data-field="clicks"]')
    click(clicksCell?.querySelector('button') ?? null)
    const input = clicksCell?.querySelector<HTMLInputElement>('input[type="number"]') ?? null
    changeInput(input, '8')
    await pressEnter(input)

    expect(mocks.patch).toHaveBeenCalledWith('/sales-channels/channel-1/analytics/analytics-1', {
      clicks: 8,
    })
    for (const key of keys) expect(queryClient.getQueryState(key)?.isInvalidated).toBe(true)
  })

  it('keeps columns constrained while a cell is being edited', async () => {
    const { container } = await renderTable(last7Days)
    const table = container.querySelector('table')
    const clicksCell = container.querySelector<HTMLElement>('[data-field="clicks"]')

    click(clicksCell?.querySelector('button') ?? null)
    const input = clicksCell?.querySelector<HTMLInputElement>('input[type="number"]')

    expect(table?.className).toContain('table-fixed')
    expect(input?.className).toContain('min-w-0')
    expect(input?.parentElement?.className).toContain('min-w-0')
  })

  it('rejects an invalid count edit and restores the saved value', async () => {
    const { container } = await renderTable(last7Days)
    const clicksCell = container.querySelector<HTMLElement>('[data-field="clicks"]')
    click(clicksCell?.querySelector('button') ?? null)
    const input = clicksCell?.querySelector<HTMLInputElement>('input[type="number"]') ?? null
    changeInput(input, '1.5')
    await pressEnter(input)

    expect(mocks.patch).not.toHaveBeenCalled()
    expect(mocks.toastError).toHaveBeenCalledWith('Value must be a whole number')
    expect(clicksCell?.textContent).toContain('12')
  })

  it('masks spend and disables editing when finance is hidden', async () => {
    useAuthStore.setState({ user: { hideFinance: true } as never })
    const { container } = await renderTable(last7Days)
    const spendButton = container.querySelector<HTMLButtonElement>('[data-field="spend"] button')

    expect(spendButton?.textContent).toBe('••••••')
    expect(spendButton?.disabled).toBe(true)
  })
})

async function renderTable(initialRange: AnalyticsDateRange) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })

  async function rerender(range: AnalyticsDateRange) {
    act(() => {
      root.render(
        <QueryClientProvider client={queryClient}>
          <AnalyticsEntriesTable channelId="channel-1" range={range} />
        </QueryClientProvider>,
      )
    })
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 10))
    })
  }

  await rerender(initialRange)
  return { container, queryClient, rerender }
}

async function clickButton(container: HTMLElement, label: string, byAriaLabel = false) {
  const button = Array.from(container.querySelectorAll('button')).find(
    (candidate) =>
      (byAriaLabel ? candidate.getAttribute('aria-label') : candidate.textContent) === label,
  )
  if (!button) throw new Error(`Button not found: ${label}`)
  await act(async () => {
    button.click()
    await new Promise((resolve) => setTimeout(resolve, 10))
  })
}

function click(button: HTMLButtonElement | null) {
  if (!button) throw new Error('Editable button not found')
  act(() => button.click())
}

function changeInput(input: HTMLInputElement | null, value: string) {
  if (!input) throw new Error('Editable input not found')
  act(() => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
    setter?.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.dispatchEvent(new Event('change', { bubbles: true }))
  })
}

async function pressEnter(input: HTMLInputElement | null) {
  if (!input) throw new Error('Editable input not found')
  await act(async () => {
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    await new Promise((resolve) => setTimeout(resolve, 10))
  })
}

function lastGetParams() {
  const call = mocks.get.mock.calls.at(-1)
  return call?.[1]?.params
}

const last7Days: AnalyticsDateRange = {
  preset: '7d',
  startDate: '2026-08-13',
  endDate: '2026-08-19',
}

const allTime: AnalyticsDateRange = { preset: 'all', startDate: '', endDate: '' }

const entry = {
  id: 'analytics-1',
  channelId: 'channel-1',
  date: '2026-08-19T00:00:00.000Z',
  impressions: 1_000,
  clicks: 12,
  conversions: 1,
  spend: '10.5',
  metadata: null,
  createdById: 'user-1',
  createdAt: '2026-08-19T00:00:00.000Z',
  updatedAt: '2026-08-19T00:00:00.000Z',
}
