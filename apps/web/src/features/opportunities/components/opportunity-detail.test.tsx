// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { OpportunityInfo } from '../types'

const mocks = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn() }))

vi.mock('@/shared/lib/api', () => ({ api: { get: mocks.get, put: mocks.put } }))

import { OpportunityDetail } from './opportunity-detail'

const roots: Root[] = []
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

beforeEach(() => {
  vi.clearAllMocks()
  mocks.get.mockResolvedValue({ data: { data: [], nextCursor: null } })
  mocks.put.mockResolvedValue({ data: { data: opportunity } })
})

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
})

describe('OpportunityDetail', () => {
  it('uses the task-style shell with permanent properties and activity regions', async () => {
    const container = await renderDetail()

    expect(container.querySelector('[data-testid="opportunity-detail-topbar"]')).not.toBeNull()
    expect(container.querySelector('[data-testid="opportunity-detail-summary"]')).not.toBeNull()
    expect(container.querySelector('[data-testid="opportunity-detail-properties"]')).not.toBeNull()
    expect(container.querySelector('[data-testid="opportunity-detail-main"]')).not.toBeNull()
    expect(container.querySelector('[data-testid="entity-detail-activity"]')).not.toBeNull()
    expect(container.textContent).toContain('Description')
    expect(container.textContent).toContain('BD Notes & Corrections')
    expect(container.querySelector('[role="tablist"]')).toBeNull()
    expect(
      [...container.querySelectorAll('button')].some((button) => button.textContent === 'Activity'),
    ).toBe(false)
  })

  it('offers opportunity actions from the task-style overflow menu', async () => {
    const container = await renderDetail()
    const moreButton = container.querySelector<HTMLButtonElement>(
      '[aria-label="More opportunity actions"]',
    )

    await act(async () => moreButton?.click())

    expect(container.textContent).toContain('Copy opportunity link')
  })

  it('keeps account in the header and contact fields in the primary grid', async () => {
    const container = await renderDetail()
    const primaryProperties = container.querySelector(
      '[data-testid="opportunity-primary-properties"]',
    )

    expect(
      container.querySelector('[data-testid="opportunity-detail-topbar"]')?.textContent,
    ).toContain('b-prog')
    expect(
      container.querySelector('[data-testid="opportunity-detail-properties"]')?.textContent,
    ).not.toContain('b-prog')
    expect(primaryProperties?.textContent).toContain('Contact')
    expect(primaryProperties?.textContent).toContain('Sales Channel')
  })

  it('allows platform and budget updates from the properties grid', async () => {
    const container = await renderDetail()
    const platformTrigger = [...container.querySelectorAll('button')].find(
      (button) => button.textContent?.trim() === 'Fiverr',
    )

    expect(platformTrigger).toBeDefined()
    expect(platformTrigger?.className).not.toContain('truncate')
    await act(async () => platformTrigger?.click())
    const upworkOption = [...document.body.querySelectorAll('button')].find(
      (button) => button.textContent?.trim() === 'Upwork',
    )
    await act(async () => {
      upworkOption?.click()
      await new Promise((resolve) => setTimeout(resolve, 0))
    })
    expect(mocks.put).toHaveBeenCalledWith(`/opportunities/${opportunity.id}`, {
      platform: 'UPWORK',
    })

    mocks.put.mockClear()
    const budgetTrigger = container.querySelector<HTMLButtonElement>(
      'button[title="Click to edit budget"]',
    )
    expect(budgetTrigger).not.toBeNull()
    expect(budgetTrigger?.className).not.toContain('truncate')
    await act(async () => budgetTrigger?.click())
    const amount = document.body.querySelector<HTMLInputElement>('input[placeholder="Amount"]')
    await act(async () => {
      const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
      setValue?.call(amount, '3500')
      amount?.dispatchEvent(new Event('input', { bubbles: true }))
    })
    const hourly = [...document.body.querySelectorAll('button')].find(
      (button) => button.textContent?.trim() === 'Hourly',
    )
    await act(async () => hourly?.click())
    const save = [...document.body.querySelectorAll('button')].find(
      (button) => button.textContent?.trim() === 'Save',
    )
    await act(async () => {
      save?.click()
      await new Promise((resolve) => setTimeout(resolve, 0))
    })
    expect(mocks.put).toHaveBeenCalledWith(`/opportunities/${opportunity.id}`, {
      budget: 3500,
      budgetType: 'HOURLY',
    })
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
      <QueryClientProvider client={client}>
        <OpportunityDetail opportunity={opportunity} onClose={() => {}} onStatusChange={() => {}} />
      </QueryClientProvider>,
    )
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
  return document.body
}

const opportunity: OpportunityInfo = {
  id: '11111111-1111-4111-8111-111111111111',
  title: 'Phase 2 Milestone 3',
  description: 'Onboarding videos and knowledge-base links.',
  type: 'INBOUND_INQUIRY',
  status: 'IN_PROGRESS',
  platform: 'FIVERR',
  sourceUrl: 'https://example.com/opportunity',
  postedAt: '2026-08-01T10:00:00.000Z',
  budget: '2000',
  budgetType: 'FIXED',
  budgetRaw: null,
  duration: '1 week',
  deliveryDays: 7,
  category: 'Development',
  subcategory: 'AI Apps',
  techStack: ['React'],
  responseCount: 1,
  references: [],
  additionalInfo: '',
  metadata: null,
  accountContactId: null,
  accountId: '22222222-2222-4222-8222-222222222222',
  account: { id: '22222222-2222-4222-8222-222222222222', name: 'b-prog' },
  conversationId: null,
  sourceMessageId: null,
  assignedToId: null,
  salesChannelId: null,
  lostReason: null,
  lostNote: null,
  createdAt: '2026-08-01T10:00:00.000Z',
  updatedAt: '2026-08-01T10:00:00.000Z',
}
