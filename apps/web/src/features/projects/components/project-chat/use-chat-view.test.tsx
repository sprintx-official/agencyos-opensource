// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter, useLocation } from 'react-router'
import { afterEach, describe, expect, it } from 'vitest'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

import { useChatView } from './use-chat-view'
import type { ChatView } from './chat-views'

const roots: Root[] = []

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
})

function Harness({
  enabled,
  isProjectMode,
  isDmMode,
  select,
}: {
  enabled?: boolean
  isProjectMode: boolean
  isDmMode: boolean
  select?: ChatView
}) {
  const { views, activeView, setActiveView } = useChatView({ enabled, isProjectMode, isDmMode })
  const location = useLocation()

  return (
    <div
      data-testid="state"
      data-views={views.join(',')}
      data-active={activeView}
      data-search={location.search}
    >
      {select && (
        <button type="button" onClick={() => setActiveView(select)}>
          go
        </button>
      )}
    </div>
  )
}

function render(initialUrl: string, element: React.ReactElement) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  act(() => root.render(<MemoryRouter initialEntries={[initialUrl]}>{element}</MemoryRouter>))
  return container
}

describe('useChatView', () => {
  it('reads the active view from the url', () => {
    const container = render(
      '/conversations/c1?view=tasks',
      <Harness isProjectMode isDmMode={false} enabled />,
    )
    const state = container.querySelector('[data-testid="state"]')

    expect(state?.getAttribute('data-active')).toBe('tasks')
    expect(state?.getAttribute('data-views')).toBe(
      'chat,tasks,calendar,deliverables,docs,blockers,files',
    )
  })

  it('ignores a view the conversation does not offer', () => {
    const container = render(
      '/conversations/c1?view=docs',
      <Harness isProjectMode={false} isDmMode enabled />,
    )

    expect(container.querySelector('[data-testid="state"]')?.getAttribute('data-active')).toBe(
      'chat',
    )
  })

  it('offers no tabs when disabled', () => {
    const container = render(
      '/conversations/c1?view=tasks',
      <Harness isProjectMode isDmMode={false} />,
    )
    const state = container.querySelector('[data-testid="state"]')

    expect(state?.getAttribute('data-views')).toBe('')
    expect(state?.getAttribute('data-active')).toBe('chat')
  })

  it('writes the selected view to the url and clears it for chat', () => {
    const container = render(
      '/conversations/c1',
      <Harness isProjectMode isDmMode={false} enabled select="blockers" />,
    )
    act(() => (container.querySelector('button') as HTMLButtonElement).click())

    expect(container.querySelector('[data-testid="state"]')?.getAttribute('data-search')).toBe(
      '?view=blockers',
    )

    act(() => roots[roots.length - 1].unmount())
    roots.pop()

    const back = render(
      '/conversations/c1?view=blockers',
      <Harness isProjectMode isDmMode={false} enabled select="chat" />,
    )
    act(() => (back.querySelector('button') as HTMLButtonElement).click())

    expect(back.querySelector('[data-testid="state"]')?.getAttribute('data-search')).toBe('')
  })
})
