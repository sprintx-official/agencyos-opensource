// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it } from 'vitest'
import { OpportunityDetailLayout } from './opportunity-detail-layout'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
const roots: Root[] = []

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
})

describe('OpportunityDetailLayout', () => {
  it('uses the task-style workspace, properties, content, and activity regions without tabs', () => {
    const container = renderLayout()

    expect(container.querySelector('[data-testid="opportunity-detail-workspace"]')).not.toBeNull()
    expect(
      container.querySelector('[data-testid="opportunity-detail-properties"]')?.textContent,
    ).toContain('Properties')
    expect(container.querySelector('[data-testid="opportunity-detail-main"]')?.textContent).toBe(
      'Content',
    )
    expect(
      container.querySelector('[data-testid="opportunity-detail-activity-region"]')?.textContent,
    ).toBe('Activity')
    expect(container.querySelector('[role="tablist"]')).toBeNull()
  })

  it('opens and closes the mobile properties surface', () => {
    const container = renderLayout()
    const properties = container.querySelector<HTMLElement>(
      '[data-testid="opportunity-detail-properties"]',
    )!

    expect(properties.getAttribute('data-mobile-open')).toBe('false')
    act(() => button(container, 'Show properties').click())
    expect(properties.getAttribute('data-mobile-open')).toBe('true')
    act(() => button(container, 'Close properties').click())
    expect(properties.getAttribute('data-mobile-open')).toBe('false')
  })
})

function renderLayout() {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  act(() => {
    root.render(
      <OpportunityDetailLayout
        topbar={<div>Topbar</div>}
        summary={<div>Summary</div>}
        properties={<div>Properties</div>}
        content={<div>Content</div>}
        activity={<div>Activity</div>}
      />,
    )
  })
  return container
}

function button(container: HTMLElement, label: string) {
  const match = container.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)
  if (!match) throw new Error(`Missing ${label} button`)
  return match
}
