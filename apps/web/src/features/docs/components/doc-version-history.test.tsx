// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import type { DocInfo } from '@agencyos/types'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  historyProps: vi.fn(),
  onHistory: vi.fn(),
}))

vi.mock('@/features/version-history', () => ({
  VersionHistoryView: (props: unknown) => {
    mocks.historyProps(props)
    return <div>History view</div>
  },
}))

vi.mock('../hooks/use-docs', () => ({
  useUpdateDoc: () => ({ mutate: vi.fn() }),
}))

vi.mock('@/shared/hooks/use-clamp-to-viewport', () => ({
  useClampToViewport: () => ({ left: 10, top: 10 }),
}))

import { DocEditorActions } from './doc-editor-actions'
import { DocContextMenu } from './doc-context-menu'
import { DocHistoryTimestamp } from './doc-history-timestamp'
import { DocVersionHistory } from './doc-version-history'

const roots: Root[] = []
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

beforeEach(() => vi.clearAllMocks())

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
})

describe('document version history entry points', () => {
  it('opens history from the edited timestamp and explains the action', () => {
    const container = render(
      <DocHistoryTimestamp updatedAt="2026-08-23T12:00:00.000Z" onOpen={mocks.onHistory} />,
    )

    expect(container.querySelector('[role="tooltip"]')?.textContent).toBe('View page history')
    act(() => button(container, 'View page history').click())
    expect(mocks.onHistory).toHaveBeenCalledOnce()
  })

  it('renders a plain timestamp when history is unavailable', () => {
    const container = render(<DocHistoryTimestamp updatedAt="2026-08-23T12:00:00.000Z" />)

    expect(container.textContent?.trim()).not.toBe('')
    expect(findButton(container, 'View page history')).toBeUndefined()
    expect(container.querySelector('[role="tooltip"]')).toBeNull()
  })

  it('does not expose the legacy toolbar history action', () => {
    const legacyHistoryProp = { onHistory: mocks.onHistory } as Record<string, unknown>
    const container = render(
      <DocEditorActions
        docId="doc-1"
        isPinned={false}
        canEdit
        copied={false}
        collaborationStatus="live"
        collaborators={[]}
        onCopy={vi.fn()}
        onPin={vi.fn()}
        {...legacyHistoryProp}
      />,
    )

    expect(findButton(container, 'History')).toBeUndefined()
  })

  it('opens history from the document context menu before destructive actions', () => {
    const container = render(
      <DocContextMenu
        doc={doc}
        position={{ x: 10, y: 10 }}
        canEdit
        currentUserId="user-1"
        onClose={vi.fn()}
        onHistory={mocks.onHistory}
        onDelete={vi.fn()}
      />,
    )

    const labels = [...container.querySelectorAll('button')].map((item) => item.textContent?.trim())
    expect(labels.indexOf('Version history')).toBeLessThan(labels.indexOf('Delete'))

    act(() => button(container, 'Version history').click())
    expect(mocks.onHistory).toHaveBeenCalledWith('doc-1')
  })

  it('maps the selected document to a DOCUMENT history subject', () => {
    render(
      <DocVersionHistory
        docId="doc-1"
        title="Project brief"
        onClose={vi.fn()}
        onRestored={vi.fn()}
      />,
    )

    expect(mocks.historyProps).toHaveBeenCalledWith(
      expect.objectContaining({
        currentTitle: 'Project brief',
        subject: { kind: 'DOCUMENT', id: 'doc-1' },
      }),
    )
  })

  it('hides every history entry from view-only users', () => {
    const menu = render(
      <DocContextMenu
        doc={doc}
        position={{ x: 10, y: 10 }}
        canEdit={false}
        currentUserId="user-2"
        onClose={vi.fn()}
        onHistory={mocks.onHistory}
      />,
    )

    expect(findButton(menu, 'Version history')).toBeUndefined()
  })
})

function render(node: React.ReactNode) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  act(() => root.render(node))
  return container
}

function findButton(container: HTMLElement, label: string) {
  return [...container.querySelectorAll('button')].find(
    (candidate) =>
      candidate.textContent?.trim() === label || candidate.getAttribute('aria-label') === label,
  ) as HTMLButtonElement | undefined | null
}

function button(container: HTMLElement, label: string) {
  const match = findButton(container, label)
  if (!match) throw new Error(`Missing ${label} button`)
  return match
}

const doc = {
  id: 'doc-1',
  title: 'Project brief',
  content: '<p>Body</p>',
  isPinned: false,
  projectId: null,
  accountId: null,
  parentId: null,
  createdBy: { id: 'user-1' },
} as DocInfo
