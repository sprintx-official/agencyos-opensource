// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CareersEmailBulkActions } from './careers-email-bulk-actions'

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const roots: Root[] = []

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
})

describe('CareersEmailBulkActions', () => {
  it('shows selection actions and disables them while creating', () => {
    const onCreate = vi.fn()
    const onClear = vi.fn()
    const view = renderActions({ selectedCount: 2, onCreate, onClear })

    expect(view.container.textContent).toContain('2 selected')
    act(() => button('Create selected').click())
    act(() => button('Clear').click())
    expect(onCreate).toHaveBeenCalledOnce()
    expect(onClear).toHaveBeenCalledOnce()

    view.render({ selectedCount: 2, pendingAction: 'create', onCreate, onClear })
    expect(button('Creating 2 candidates…').disabled).toBe(true)
    expect(button('Dismiss selected').disabled).toBe(true)
  })

  it('confirms that dismissal keeps the original mailbox emails', () => {
    const onDismiss = vi.fn()
    renderActions({ selectedCount: 2, onDismiss })

    act(() => button('Dismiss selected').click())

    expect(document.body.textContent).toContain('The original mailbox emails will not be deleted.')
    act(() => button('Dismiss applications').click())
    expect(onDismiss).toHaveBeenCalledOnce()
  })
})

interface Overrides {
  selectedCount?: number
  pendingAction?: 'create' | 'dismiss' | null
  onCreate?: () => void
  onDismiss?: () => void
  onClear?: () => void
}

function renderActions(initial: Overrides = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  const render = (overrides: Overrides = initial) =>
    act(() =>
      root.render(
        <CareersEmailBulkActions
          selectedCount={overrides.selectedCount ?? 1}
          pendingAction={overrides.pendingAction ?? null}
          onCreate={overrides.onCreate ?? (() => undefined)}
          onDismiss={overrides.onDismiss ?? (() => undefined)}
          onClear={overrides.onClear ?? (() => undefined)}
        />,
      ),
    )
  render()
  return { container, render }
}

function button(label: string): HTMLButtonElement {
  const found = [...document.querySelectorAll('button')].find(
    (candidate) => candidate.textContent?.trim() === label,
  )
  expect(found).toBeInstanceOf(HTMLButtonElement)
  return found as HTMLButtonElement
}
