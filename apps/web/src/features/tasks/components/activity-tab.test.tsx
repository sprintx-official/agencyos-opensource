// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ get: vi.fn() }))

vi.mock('@/shared/lib/api', () => ({ api: { get: mocks.get } }))

import { ActivityTab } from './activity-tab'
import { usePresenceStore } from '@/shared/lib/presence-store'

const roots: Root[] = []
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

beforeEach(() => {
  vi.clearAllMocks()
  usePresenceStore.getState().setOnlineUserIds([])
  mocks.get.mockImplementation(
    (_url: string, config?: { params?: { filter?: string; cursor?: string } }) => {
      const filter = config?.params?.filter ?? 'all'
      const cursor = config?.params?.cursor
      if (filter === 'all' && cursor === 'all-older') {
        return Promise.resolve({
          data: { data: [historyEvent('history-8', '2026-08-18T08:00:00.000Z')], nextCursor: null },
        })
      }
      if (filter === 'comments') {
        return Promise.resolve({
          data: { data: [commentEvent('comment-9', '2026-08-18T09:00:00.000Z')], nextCursor: null },
        })
      }
      if (filter === 'history') {
        return Promise.resolve({
          data: {
            data: [historyEvent('history-10', '2026-08-18T10:00:00.000Z')],
            nextCursor: null,
          },
        })
      }
      return Promise.resolve({
        data: {
          data: [
            historyEvent('history-10', '2026-08-18T10:00:00.000Z'),
            commentEvent('comment-9', '2026-08-18T09:00:00.000Z'),
          ],
          nextCursor: 'all-older',
        },
      })
    },
  )
})

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
})

describe('ActivityTab', () => {
  it('collapses and expands the desktop activity panel', async () => {
    const container = await renderActivity({ panel: true })
    const panel = container.querySelector<HTMLElement>('[data-testid="task-detail-activity"]')
    if (!panel) throw new Error('Missing activity panel')

    expect(panel.className).toContain('lg:w-[392px]')
    act(() => button(container, 'Collapse activity').click())
    expect(panel.getAttribute('data-collapsed')).toBe('true')
    expect(panel.className).toContain('lg:w-12')
    expect(button(container, 'Expand activity')).not.toBeNull()
  })

  it('opens the desktop activity panel at the latest event only once', async () => {
    const scrollHeight = vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockReturnValue(640)
    const scrollTop = vi.spyOn(Element.prototype, 'scrollTop', 'set')

    try {
      const container = await renderActivity({ panel: true })

      expect(scrollTop).toHaveBeenCalledWith(640)
      const initialScrolls = scrollTop.mock.calls.length

      await clickFilter(container, 'Comments')

      expect(scrollTop).toHaveBeenCalledTimes(initialScrolls)
    } finally {
      scrollHeight.mockRestore()
      scrollTop.mockRestore()
    }
  })

  it('merges comments and history chronologically and switches filters', async () => {
    const container = await renderActivity()

    expect(eventText(container)).toEqual([
      expect.stringContaining('Confirmed on touch devices.'),
      expect.stringContaining('changed priority from Low to Medium'),
    ])
    expect(button(container, 'All').getAttribute('aria-pressed')).toBe('true')
    expect(mocks.get).toHaveBeenCalledWith('/tasks/task-1/timeline', {
      params: { filter: 'all', limit: 10, cursor: undefined },
    })

    await clickFilter(container, 'Comments')
    expect(container.textContent).toContain('Confirmed on touch devices.')
    expect(container.textContent).not.toContain('changed priority from Low to Medium')

    await clickFilter(container, 'History')
    expect(container.textContent).not.toContain('Confirmed on touch devices.')
    expect(container.textContent).toContain('changed priority from Low to Medium')
  })

  it('prepends older events and preserves the loaded All page across filters', async () => {
    const container = await renderActivity()
    const load = button(container, 'Load older activity')
    const timeline = container.querySelector('[data-testid="task-timeline"]')!

    expect(load.compareDocumentPosition(timeline) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    await act(async () => {
      load.click()
      await new Promise((resolve) => setTimeout(resolve, 0))
    })

    expect(eventText(container)).toEqual([
      expect.stringContaining('older history event'),
      expect.stringContaining('Confirmed on touch devices.'),
      expect.stringContaining('changed priority from Low to Medium'),
    ])
    expect(mocks.get).toHaveBeenCalledWith('/tasks/task-1/timeline', {
      params: { filter: 'all', limit: 10, cursor: 'all-older' },
    })

    await clickFilter(container, 'Comments')
    await clickFilter(container, 'All')
    expect(container.textContent).toContain('older history event')
  })

  it('positions the avatar wrapper outside the comment text flow', async () => {
    const container = await renderActivity()
    const avatar = container.querySelector('[data-testid="task-comment-avatar"]')

    expect(avatar).not.toBeNull()
    expect(avatar?.className).toContain('absolute')
    expect(avatar?.querySelector('.absolute')).toBeNull()
  })

  it('shows the history actor avatar with an online indicator from presence', async () => {
    usePresenceStore.getState().setOnlineUserIds(['user-1'])

    const container = await renderActivity()
    const historyRow = [...container.querySelectorAll('[data-testid="task-timeline-event"]')].find(
      (element) => element.textContent?.includes('changed priority from Low to Medium'),
    )

    expect(historyRow?.querySelector('[aria-label="Online"]')).not.toBeNull()
    expect(historyRow?.textContent).toContain('Henry Brooks')
  })

  it('styles comment bodies as bubbles only in the desktop activity panel', async () => {
    const panel = await renderActivity({ panel: true })
    const panelCard = panel.querySelector<HTMLElement>('[data-testid="task-comment-card"]')
    const panelBody = panel.querySelector<HTMLElement>('[data-testid="task-comment-body"]')
    if (!panelCard || !panelBody) throw new Error('Missing panel comment card')

    expect(panelBody.textContent).toBe('Confirmed on touch devices.')
    expect(panelCard.className).toContain('lg:bg-panel')
    expect(panelCard.className).toContain('lg:border')
    expect(panelCard.className).toContain('lg:rounded-[10px]')
    const reactionRow = panelCard.querySelector<HTMLElement>(
      '[data-testid="task-comment-reaction-row"]',
    )
    expect(reactionRow).not.toBeNull()
    expect(reactionRow?.className).toContain('border-t')

    const inline = await renderActivity()
    const inlineCard = inline.querySelector<HTMLElement>('[data-testid="task-comment-card"]')
    if (!inlineCard) throw new Error('Missing inline comment card')

    expect(inlineCard.className).not.toContain('lg:bg-panel')
    expect(inlineCard.className).not.toContain('lg:border')
  })

  it('explains when the selected filter has no comments', async () => {
    mocks.get.mockImplementation((_url: string, config?: { params?: { filter?: string } }) =>
      Promise.resolve({
        data: {
          data:
            config?.params?.filter === 'comments'
              ? []
              : [historyEvent('history-1', '2026-08-18T08:00:00.000Z')],
          nextCursor: null,
        },
      }),
    )
    const container = await renderActivity()

    await clickFilter(container, 'Comments')

    expect(container.textContent).toContain('No comments yet')
  })
})

async function renderActivity(props: Partial<React.ComponentProps<typeof ActivityTab>> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })

  await act(async () => {
    root.render(
      <QueryClientProvider client={client}>
        <ActivityTab taskId="task-1" {...props} />
      </QueryClientProvider>,
    )
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
  await act(async () => new Promise((resolve) => setTimeout(resolve, 0)))
  return container
}

function historyEvent(id: string, occurredAt: string) {
  return {
    id: `history:${id}`,
    kind: 'history',
    occurredAt,
    history: {
      id,
      action: id === 'history-8' ? 'CREATED' : 'UPDATED',
      description:
        id === 'history-8' ? 'older history event' : 'changed priority from Low to Medium',
      createdAt: occurredAt,
      user: { id: 'user-1', firstName: 'Henry', lastName: 'Brooks', avatarUrl: null },
    },
  }
}

function commentEvent(id: string, occurredAt: string) {
  return {
    id: `comment:${id}`,
    kind: 'comment',
    occurredAt,
    comment: {
      id,
      taskId: 'task-1',
      authorId: 'user-2',
      content: 'Confirmed on touch devices.',
      createdAt: occurredAt,
      updatedAt: occurredAt,
      author: { id: 'user-2', firstName: 'Sara', lastName: 'Malik', avatarUrl: null },
      reactions: [],
    },
  }
}

function eventText(container: HTMLElement) {
  return [...container.querySelectorAll('[data-testid="task-timeline-event"]')].map(
    (element) => element.textContent ?? '',
  )
}

async function clickFilter(container: HTMLElement, label: string) {
  await act(async () => {
    button(container, label).click()
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
  await act(async () => new Promise((resolve) => setTimeout(resolve, 0)))
}

function button(container: HTMLElement, label: string) {
  const match = [...container.querySelectorAll('button')].find(
    (candidate) =>
      candidate.textContent?.trim() === label || candidate.getAttribute('aria-label') === label,
  )
  if (!match) throw new Error(`Missing ${label} button`)
  return match as HTMLButtonElement
}
