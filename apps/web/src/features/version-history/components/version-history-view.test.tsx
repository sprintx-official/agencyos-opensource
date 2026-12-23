// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  fetchNextPage: vi.fn(),
  list: vi.fn(),
  onClose: vi.fn(),
  onRestored: vi.fn(),
  restore: vi.fn(),
  restorePending: false,
  selection: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
}))

vi.mock('../hooks/use-version-history', () => ({
  useVersionHistory: mocks.list,
  useVersionHistorySelection: mocks.selection,
  useRestoreVersionHistory: () => ({
    isPending: mocks.restorePending,
    mutateAsync: mocks.restore,
  }),
}))

vi.mock('sonner', () => ({
  toast: { error: mocks.toastError, success: mocks.toastSuccess },
}))

import { VersionHistoryView } from './version-history-view'

const roots: Root[] = []
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

beforeEach(() => {
  vi.clearAllMocks()
  mocks.restorePending = false
  mocks.list.mockReturnValue({
    data: { pages: [{ data: [currentRevision, olderRevision], nextCursor: 'next-page' }] },
    error: null,
    fetchNextPage: mocks.fetchNextPage,
    hasNextPage: true,
    isFetchingNextPage: false,
    isLoading: false,
  })
  mocks.selection.mockImplementation((_subject, revisionId: string | null) => ({
    data: revisionId ? selections[revisionId] : undefined,
    error: null,
    isLoading: false,
  }))
  mocks.restore.mockResolvedValue(undefined)
})

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
  document.body.style.overflow = ''
})

describe('VersionHistoryView', () => {
  it('shows the exact version by default and exposes changes on demand', async () => {
    const container = await renderView()
    const preview = container.querySelector('[aria-label="Version preview"]')

    expect(container.textContent).toContain('Project brief')
    expect(container.querySelector('[data-testid="version-history-document"]')).not.toBeNull()
    expect(button(container, 'Version').getAttribute('aria-pressed')).toBe('true')
    expect(button(container, 'Changes').getAttribute('aria-pressed')).toBe('false')
    expect(container.querySelector('[aria-label="Change legend"]')).toBeNull()
    expect(preview?.textContent).toContain('Current copy')
    expect(preview?.textContent).not.toContain('Previous copy')
    expect(container.textContent).toContain('Current Version')
    expect(container.textContent).toContain('Sam Brooks')
    expect(button(container, 'and 1 other')).not.toBeNull()
    expect(button(container, 'Restore this version').disabled).toBe(true)

    act(() => button(container, 'Changes').click())
    expect(button(container, 'Changes').getAttribute('aria-pressed')).toBe('true')
    const legend = container.querySelector('[aria-label="Change legend"]')
    const previewMode = container.querySelector('[aria-label="Preview mode"]')
    expect(legend?.textContent).toContain('Added')
    expect(legend?.textContent).toContain('Removed')
    expect(legend?.nextElementSibling).toBe(previewMode)
    expect(preview?.querySelector('del')?.textContent).toBe('Previous')
    expect(preview?.querySelector('ins')?.textContent).toBe('Current')

    act(() => button(container, 'and 1 other').click())
    expect(
      container.querySelector('[role="dialog"][aria-label="Version contributors"]')?.textContent,
    ).toContain('Alex Rivera')

    await act(async () => {
      button(container, 'Load more').click()
      await Promise.resolve()
    })
    expect(mocks.fetchNextPage).toHaveBeenCalledOnce()
  })

  it('selects and restores an older version, then closes the history view', async () => {
    const container = await renderView()

    act(() => revisionButton(container, 'revision-1').click())
    expect(container.getAttribute('data-mobile-view')).toBe('preview')
    expect(button(container, 'Restore this version').disabled).toBe(false)
    expect(container.querySelector('[aria-label="Version preview"]')?.textContent).toContain(
      'Previous copy',
    )

    await act(async () => {
      button(container, 'Restore this version').click()
      await Promise.resolve()
    })

    expect(mocks.restore).toHaveBeenCalledWith('revision-1')
    expect(mocks.toastSuccess).toHaveBeenCalledWith('Version restored')
    expect(mocks.onRestored).toHaveBeenCalledOnce()
    expect(mocks.onClose).toHaveBeenCalledOnce()
  })

  it('returns to the mobile timeline and closes on Escape', async () => {
    const container = await renderView()

    act(() => revisionButton(container, 'revision-1').click())
    act(() => button(container, 'Back to versions').click())
    expect(container.getAttribute('data-mobile-view')).toBe('timeline')

    act(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })))
    expect(mocks.onClose).toHaveBeenCalledOnce()
  })

  it('keeps the view open and reports a failed restore', async () => {
    mocks.restore.mockRejectedValue(new Error('Request failed'))
    const container = await renderView()

    act(() => revisionButton(container, 'revision-1').click())
    await act(async () => {
      button(container, 'Restore this version').click()
      await Promise.resolve()
    })

    expect(mocks.toastError).toHaveBeenCalledWith('Could not restore this version')
    expect(mocks.onRestored).not.toHaveBeenCalled()
    expect(mocks.onClose).not.toHaveBeenCalled()
  })

  it('disables restore while the selected revision is being restored', async () => {
    mocks.restorePending = true
    const container = await renderView()

    act(() => revisionButton(container, 'revision-1').click())

    expect(button(container, 'Restoring…').disabled).toBe(true)
  })
})

async function renderView() {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  await act(async () => {
    root.render(
      <VersionHistoryView
        currentTitle="Project brief"
        subject={{ kind: 'DOCUMENT', id: 'document-1' }}
        onClose={mocks.onClose}
        onRestored={mocks.onRestored}
      />,
    )
    await Promise.resolve()
  })
  return document.body.querySelector<HTMLElement>('[role="dialog"][aria-label="Version history"]')!
}

function button(container: HTMLElement, label: string) {
  const match = [...container.querySelectorAll('button')].find(
    (candidate) =>
      candidate.textContent?.trim() === label || candidate.getAttribute('aria-label') === label,
  )
  if (!(match instanceof HTMLButtonElement)) throw new Error(`Missing ${label} button`)
  return match
}

function revisionButton(container: HTMLElement, revisionId: string) {
  const match = container.querySelector<HTMLButtonElement>(`[data-version-id="${revisionId}"]`)
  if (!match) throw new Error(`Missing ${revisionId} revision`)
  return match
}

const sam = {
  id: 'user-1',
  firstName: 'Sam',
  lastName: 'Brooks',
  avatarUrl: null,
}

const alex = {
  id: 'user-2',
  firstName: 'Alex',
  lastName: 'Rivera',
  avatarUrl: null,
}

const currentRevision = {
  id: 'revision-2',
  title: 'Project brief',
  trigger: 'AUTO' as const,
  restoredFromId: null,
  createdAt: '2026-08-23T12:00:00.000Z',
  primaryEditor: sam,
  contributors: [sam, alex],
}

const olderRevision = {
  id: 'revision-1',
  title: 'Project brief',
  trigger: 'BASELINE' as const,
  restoredFromId: null,
  createdAt: '2026-08-23T11:00:00.000Z',
  primaryEditor: alex,
  contributors: [alex],
}

const selections = {
  'revision-2': {
    revision: { ...currentRevision, content: '<p>Current copy</p>' },
    comparison: { ...olderRevision, content: '<p>Previous copy</p>' },
  },
  'revision-1': {
    revision: { ...olderRevision, content: '<p>Previous copy</p>' },
    comparison: null,
  },
}
