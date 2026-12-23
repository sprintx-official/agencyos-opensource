// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { TaskTypeSelect } from './task-type-select'

const roots: Root[] = []

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
})

describe('TaskTypeSelect', () => {
  it('makes the task type explicit for drafts and selects Bug', () => {
    const onChange = vi.fn()
    const container = renderSelect({ isDraft: true, onChange })
    const trigger = button(container, 'Type: Task')

    expect(trigger.getAttribute('aria-haspopup')).toBe('menu')
    expect(trigger.getAttribute('aria-expanded')).toBe('false')

    act(() => trigger.click())

    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(button(container, 'Client request')).toBeTruthy()
    act(() => button(container, 'Bug').click())

    expect(onChange).toHaveBeenCalledWith('BUG')
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
  })

  it('keeps read-only property controls closed', () => {
    const onChange = vi.fn()
    const container = renderSelect({ isDraft: false, onChange, property: true, disabled: true })
    const trigger = button(container, 'Task')
    act(() => trigger.click())
    expect(trigger.disabled).toBe(true)
    expect(container.querySelector('[role="menu"]')).toBeNull()
    expect(onChange).not.toHaveBeenCalled()
  })

  it('keeps the compact type label for persisted tasks', () => {
    const container = renderSelect({ isDraft: false, onChange: () => {} })

    expect(button(container, 'Task')).toBeTruthy()
    expect(container.textContent).not.toContain('Type:')
  })
})

function renderSelect({
  isDraft,
  onChange,
  property,
  disabled,
}: {
  isDraft: boolean
  property?: boolean
  disabled?: boolean
  onChange: (value: 'TASK' | 'BUG' | 'CLIENT_REQUEST') => void
}) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)

  act(() => {
    root.render(
      <TaskTypeSelect
        type="TASK"
        isDraft={isDraft}
        onChange={onChange}
        property={property}
        disabled={disabled}
      />,
    )
  })
  return container
}

function button(container: HTMLElement, label: string) {
  const match = [...container.querySelectorAll('button')].find(
    (candidate) => candidate.textContent?.replace('▾', '').trim() === label,
  )
  if (!match) throw new Error(`Missing ${label} button`)
  return match as HTMLButtonElement
}
