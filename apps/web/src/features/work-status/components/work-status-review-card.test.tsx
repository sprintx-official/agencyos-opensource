// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import type { WorkStatusReviewRow } from '@agencyos/types'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const roots: Root[] = []
let WorkStatusReviewCard: typeof import('./work-status-review-card').WorkStatusReviewCard

beforeAll(async () => {
  vi.doMock('@/shared/components/popover/popover', () => ({
    Popover: ({ open, children }: { open: boolean; children: React.ReactNode }) =>
      open ? <div>{children}</div> : null,
  }))
  vi.doMock('@/shared/lib/auth', () => ({
    useAuthStore: (selector: (state: { user: { id: string } }) => unknown) =>
      selector({ user: { id: 'lead-1' } }),
  }))
  WorkStatusReviewCard = (await import('./work-status-review-card')).WorkStatusReviewCard
})

function reviewRow(): WorkStatusReviewRow {
  return {
    user: {
      id: 'builder-1',
      firstName: 'Builder',
      lastName: 'User',
      avatarUrl: null,
      role: 'BUILDER',
      status: 'ACTIVE',
    },
    status: {
      id: 'status-1',
      userId: 'builder-1',
      date: '2026-07-27',
      expectedHours: 8,
      approvedWorkHours: 0,
      approvedBenchHours: 0,
      approvedLeaveHours: 0,
      missingHours: 8,
      status: 'MISSING',
      reviewStatus: 'PENDING',
      benchRequests: [],
    },
  }
}

function renderCard() {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  roots.push(root)

  act(() => {
    root.render(
      <QueryClientProvider client={queryClient}>
        <WorkStatusReviewCard rows={[reviewRow()]} />
      </QueryClientProvider>,
    )
  })
  return container
}

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
})

describe('WorkStatusReviewCard', () => {
  it('opens the add-bench editor inline inside the selected person row', () => {
    const container = renderCard()
    const trigger = [...container.querySelectorAll('button')].find(
      (button) => button.textContent?.trim() === 'Add bench',
    )

    act(() => trigger?.click())

    const editor = container.querySelector<HTMLElement>(
      '[role="region"][aria-label="Add bench for Builder User"]',
    )
    const personRow = trigger?.closest('article')

    expect(trigger?.getAttribute('aria-expanded')).toBe('true')
    expect(editor).not.toBeNull()
    expect(editor?.className).not.toContain('absolute')
    expect(personRow?.contains(editor ?? null)).toBe(true)
  })
})
