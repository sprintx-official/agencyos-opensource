// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

import { ChatViewTabs } from './chat-view-tabs'
import type { ChatView } from './chat-views'

const roots: Root[] = []

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
})

function render(views: ChatView[], active: ChatView, onChange: (view: ChatView) => void) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  act(() => root.render(<ChatViewTabs views={views} active={active} onChange={onChange} />))
  return container
}

describe('ChatViewTabs', () => {
  it('renders a tab per view and marks the active one', () => {
    const container = render(['chat', 'tasks', 'blockers'], 'tasks', vi.fn())
    const tabs = Array.from(container.querySelectorAll('[role="tab"]'))

    expect(tabs.map((tab) => tab.textContent)).toEqual(['Chat', 'Tasks', 'Blockers'])
    expect(tabs.map((tab) => tab.getAttribute('aria-selected'))).toEqual(['false', 'true', 'false'])
  })

  it('reports the clicked view', () => {
    const onChange = vi.fn()
    const container = render(['chat', 'tasks', 'blockers'], 'chat', onChange)
    const blockersTab = container.querySelectorAll('[role="tab"]')[2] as HTMLButtonElement

    act(() => blockersTab.click())

    expect(onChange).toHaveBeenCalledWith('blockers')
  })

  it('renders nothing when there is only the chat view', () => {
    const container = render(['chat'], 'chat', vi.fn())

    expect(container.innerHTML).toBe('')
  })
})
