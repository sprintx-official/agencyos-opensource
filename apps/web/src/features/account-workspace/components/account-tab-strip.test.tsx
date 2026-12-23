// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

import { AccountTabStrip } from './account-tab-strip'
import type { AccountTab } from '../account-tabs'
import type { ConversationInfo } from '@/features/conversations/types'

const roots: Root[] = []

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
})

function conversationTab(id: string): AccountTab {
  return {
    kind: 'conversation',
    id,
    label: id,
    scope: 'external',
    conversation: { id } as ConversationInfo,
  }
}

function render(tabs: AccountTab[], activeKey: string, onSelect = vi.fn()) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  act(() => root.render(<AccountTabStrip tabs={tabs} activeKey={activeKey} onSelect={onSelect} />))
  return container
}

const sections: AccountTab[] = [
  { kind: 'section', id: 'overview', label: 'Overview' },
  { kind: 'section', id: 'tasks', label: 'Tasks' },
]

describe('AccountTabStrip', () => {
  it('marks the active tab', () => {
    const container = render([conversationTab('c1'), ...sections], 'overview')
    const active = container.querySelector('[aria-selected="true"]')
    expect(active?.textContent).toBe('Overview')
  })

  it('collapses conversations past the visible limit behind an overflow menu', () => {
    const many = Array.from({ length: 8 }, (_, i) => conversationTab(`c${i}`))
    const container = render([...many, ...sections], 'overview')

    const overflow = container.querySelector('[aria-label="3 more conversations"]')
    expect(overflow).not.toBeNull()
    expect(container.textContent).not.toContain('c7')

    act(() => (overflow as HTMLButtonElement).click())
    expect(container.textContent).toContain('c7')
  })

  it('keeps an active overflowed conversation visible in the strip', () => {
    const many = Array.from({ length: 8 }, (_, i) => conversationTab(`c${i}`))
    const container = render([...many, ...sections], 'conv:c7')

    const visibleTabs = Array.from(container.querySelectorAll('[role="tab"]')).map(
      (el) => el.textContent,
    )
    expect(visibleTabs).toContain('c7')
  })

  it('reports the selected key on click', () => {
    const onSelect = vi.fn()
    const container = render([conversationTab('c1'), ...sections], 'overview', onSelect)

    const tasks = Array.from(container.querySelectorAll('[role="tab"]')).find(
      (el) => el.textContent === 'Tasks',
    )
    act(() => (tasks as HTMLButtonElement).click())

    expect(onSelect).toHaveBeenCalledWith('tasks')
  })
})
