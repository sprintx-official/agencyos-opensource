// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ get: vi.fn() }))

vi.mock('@/shared/lib/api', () => ({ api: { get: mocks.get } }))

import { EntityActivityPanel } from './entity-activity-panel'

const roots: Root[] = []
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

beforeEach(() => {
  vi.clearAllMocks()
  mocks.get.mockResolvedValue({
    data: {
      data: [
        {
          id: 'history:history-1',
          kind: 'history',
          occurredAt: '2026-08-19T10:00:00.000Z',
          history: {
            id: 'history-1',
            action: 'UPDATED',
            description: 'changed status to In Progress',
            createdAt: '2026-08-19T10:00:00.000Z',
            user: { id: 'user-1', firstName: 'Henry', lastName: 'Brooks', avatarUrl: null },
          },
        },
      ],
      nextCursor: null,
    },
  })
})

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
})

describe('EntityActivityPanel', () => {
  it('loads opportunity activity with the task panel filters and collapse behavior', async () => {
    const container = await renderPanel()

    expect(mocks.get).toHaveBeenCalledWith('/opportunities/opportunity-1/timeline', {
      params: { filter: 'all', limit: 10, cursor: undefined },
    })
    expect(container.textContent).toContain('changed status to In Progress')
    expect(button(container, 'All').getAttribute('aria-pressed')).toBe('true')

    act(() => button(container, 'Collapse activity').click())

    expect(
      container
        .querySelector('[data-testid="entity-detail-activity"]')
        ?.getAttribute('data-collapsed'),
    ).toBe('true')
    expect(button(container, 'Expand activity')).not.toBeNull()
  })

  it('switches opportunity timeline filters without changing the endpoint', async () => {
    const container = await renderPanel()

    await act(async () => {
      button(container, 'Comments').click()
      await new Promise((resolve) => setTimeout(resolve, 0))
    })

    expect(mocks.get).toHaveBeenCalledWith('/opportunities/opportunity-1/timeline', {
      params: { filter: 'comments', limit: 10, cursor: undefined },
    })
  })

  it('labels activity without a user as System', async () => {
    mocks.get.mockResolvedValue({
      data: {
        data: [
          {
            id: 'history:history-system',
            kind: 'history',
            occurredAt: '2026-08-19T10:00:00.000Z',
            history: {
              id: 'history-system',
              action: 'CREATED',
              description: 'automatically created this recurring task',
              createdAt: '2026-08-19T10:00:00.000Z',
              user: null,
            },
          },
        ],
        nextCursor: null,
      },
    })

    const container = await renderPanel()

    expect(container.textContent).toContain('Systemautomatically created this recurring task')
    expect(container.textContent).not.toContain('Unknownautomatically created this recurring task')
  })
})

async function renderPanel() {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  await act(async () => {
    root.render(
      <QueryClientProvider client={client}>
        <EntityActivityPanel
          entityId="opportunity-1"
          basePath="/opportunities/opportunity-1"
          cacheKey="opportunity-timeline"
          panel
        />
      </QueryClientProvider>,
    )
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
  await act(async () => new Promise((resolve) => setTimeout(resolve, 0)))
  return container
}

function button(container: HTMLElement, label: string) {
  const match = [...container.querySelectorAll('button')].find(
    (candidate) =>
      candidate.textContent?.trim() === label || candidate.getAttribute('aria-label') === label,
  )
  if (!(match instanceof HTMLButtonElement)) throw new Error(`Missing ${label} button`)
  return match
}
