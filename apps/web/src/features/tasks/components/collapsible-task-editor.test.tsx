// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it } from 'vitest'
import { CollapsibleTaskEditor } from './collapsible-task-editor'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const roots: Root[] = []

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
})

describe('CollapsibleTaskEditor', () => {
  it.each(['description', 'release notes'])(
    'expands long %s content on editor focus and stays open until collapsed',
    (label) => {
      const container = document.createElement('div')
      document.body.append(container)
      const root = createRoot(container)
      roots.push(root)

      act(() => {
        root.render(
          <CollapsibleTaskEditor
            collapsedHeight={100}
            content={`<p>${'Long content '.repeat(80)}</p>`}
            focused={false}
            label={label}
          >
            <div data-testid="editor" tabIndex={0}>
              Editor
            </div>
          </CollapsibleTaskEditor>,
        )
      })

      expect(disclosureButton(container, `Expand ${label}`)).not.toBeNull()

      act(() => editor(container).focus())

      expect(disclosureButton(container, `Expand ${label}`)).toBeNull()
      expect(disclosureButton(container, `Collapse ${label}`)).not.toBeNull()

      act(() => editor(container).blur())

      expect(disclosureButton(container, `Collapse ${label}`)).not.toBeNull()

      act(() => disclosureButton(container, `Collapse ${label}`)?.click())

      expect(disclosureButton(container, `Expand ${label}`)).not.toBeNull()
    },
  )
})

function editor(container: HTMLElement) {
  const element = container.querySelector<HTMLElement>('[data-testid="editor"]')
  if (!element) throw new Error('Expected editor')
  return element
}

function disclosureButton(container: HTMLElement, label: string) {
  return container.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)
}
