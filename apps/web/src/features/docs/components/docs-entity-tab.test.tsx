// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  listProps: vi.fn(),
  editorProps: vi.fn(),
}))

vi.mock('./docs-list-page', () => ({
  DocsListPage: (props: Record<string, unknown>) => {
    mocks.listProps(props)
    return (
      <div>
        <button onClick={() => (props.onSelectDoc as (id: string) => void)('doc-9')}>
          Open doc
        </button>
        <button onClick={() => (props.onOpenHistory as (id: string) => void)('doc-9')}>
          Open history
        </button>
      </div>
    )
  },
}))

vi.mock('./docs-editor-view', () => ({
  DocsEditorView: (props: Record<string, unknown>) => {
    mocks.editorProps(props)
    return (
      <div>
        <span>Editor {String(props.docId)}</span>
        <button onClick={() => (props.onBack as () => void)()}>All docs</button>
      </div>
    )
  },
}))

import { DocsEntityTab } from './docs-entity-tab'

const roots: Root[] = []
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

beforeEach(() => vi.clearAllMocks())

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
})

function render(node: React.ReactNode) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  act(() => root.render(node))
  return container
}

function button(container: HTMLElement, label: string) {
  const match = [...container.querySelectorAll('button')].find(
    (candidate) => candidate.textContent?.trim() === label,
  )
  if (!match) throw new Error(`Missing ${label} button`)
  return match as HTMLButtonElement
}

function lastListProps() {
  return mocks.listProps.mock.calls.at(-1)?.[0] as Record<string, unknown>
}

function lastEditorProps() {
  return mocks.editorProps.mock.calls.at(-1)?.[0] as Record<string, unknown>
}

describe('DocsEntityTab', () => {
  it('renders the shared docs list scoped to the project', () => {
    render(<DocsEntityTab entityType="project" entityId="project-1" />)

    expect(lastListProps()).toMatchObject({
      embedded: true,
      projectId: 'project-1',
      accountId: undefined,
      deliverableId: undefined,
    })
    expect(mocks.editorProps).not.toHaveBeenCalled()
  })

  it('scopes the docs list to the account for an account tab', () => {
    render(<DocsEntityTab entityType="account" entityId="account-7" />)

    expect(lastListProps()).toMatchObject({
      embedded: true,
      accountId: 'account-7',
      projectId: undefined,
    })
  })

  it('opens the doc inline and returns to the list without leaving the tab', () => {
    const container = render(<DocsEntityTab entityType="project" entityId="project-1" />)

    act(() => button(container, 'Open doc').click())

    expect(container.textContent).toContain('Editor doc-9')
    expect(lastEditorProps()).toMatchObject({
      embedded: true,
      docId: 'doc-9',
      openHistoryOnMount: false,
    })

    act(() => button(container, 'All docs').click())

    expect(container.textContent).not.toContain('Editor doc-9')
    expect(button(container, 'Open doc')).toBeTruthy()
  })

  it('opens history inline when requested from the list', () => {
    const container = render(<DocsEntityTab entityType="project" entityId="project-1" />)

    act(() => button(container, 'Open history').click())

    expect(lastEditorProps()).toMatchObject({ docId: 'doc-9', openHistoryOnMount: true })
  })
})
