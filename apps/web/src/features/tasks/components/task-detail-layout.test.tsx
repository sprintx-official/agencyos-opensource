// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it } from 'vitest'
import { TaskDetailLayout } from './task-detail-layout'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const roots: Root[] = []

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
})

describe('TaskDetailLayout', () => {
  it('keeps the task canvas and properties together without tab navigation', () => {
    const container = renderLayout()

    expect(container.querySelector('[data-testid="task-detail-main"]')?.textContent).toBe(
      'Task content',
    )
    expect(
      container.querySelector('[data-testid="task-detail-properties"]')?.textContent,
    ).toContain('Properties')
    expect(container.querySelector('[role="tablist"]')).toBeNull()
    expect(container.querySelector('[data-testid="task-detail-workspace"]')).not.toBeNull()
    expect(
      container.querySelector('[data-testid="task-detail-activity-region"]')?.textContent,
    ).toBe('Activity')
    expect(container.querySelector('[data-testid="task-detail-properties"]')?.className).toContain(
      'lg:static',
    )
    expect(container.querySelector('[data-testid="task-detail-properties"]')?.className).toContain(
      'lg:border-l-0',
    )
  })

  it('opens and closes the properties drawer for narrow layouts', () => {
    const container = renderLayout()
    const properties = container.querySelector<HTMLElement>(
      '[data-testid="task-detail-properties"]',
    )
    if (!properties) throw new Error('Missing properties region')

    expect(properties.getAttribute('data-mobile-open')).toBe('false')
    act(() => button(container, 'Show properties').click())
    expect(properties.getAttribute('data-mobile-open')).toBe('true')
    act(() => button(container, 'Close properties').click())
    expect(properties.getAttribute('data-mobile-open')).toBe('false')
  })

  it('allows task content to use the full main-column width', () => {
    const container = renderLayout()
    const main = container.querySelector('[data-testid="task-detail-main"]')

    expect(main?.firstElementChild?.className).toContain('w-full')
  })

  it('gives a focused editor the full modal workspace', () => {
    const container = renderLayout(true)

    expect(container.textContent).not.toContain('Top bar')
    expect(container.textContent).not.toContain('Summary')
    expect(container.textContent).not.toContain('Properties')
    expect(container.textContent).not.toContain('Activity')
    expect(container.querySelector('[data-testid="task-detail-main"]')?.className).toContain(
      'flex-1',
    )
    expect(container.querySelector('[aria-label="Show properties"]')).toBeNull()
  })
})

function renderLayout(focusMode = false) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  act(() => {
    root.render(
      <TaskDetailLayout
        topbar={<div>Top bar</div>}
        summary={<div>Summary</div>}
        content={<div>Task content</div>}
        properties={<div>Properties</div>}
        activity={<div>Activity</div>}
        focusMode={focusMode}
      />,
    )
  })
  return container
}

function button(container: HTMLElement, label: string) {
  const match = [...container.querySelectorAll('button')].find(
    (candidate) => candidate.getAttribute('aria-label') === label,
  )
  if (!match) throw new Error(`Missing ${label} button`)
  return match as HTMLButtonElement
}
