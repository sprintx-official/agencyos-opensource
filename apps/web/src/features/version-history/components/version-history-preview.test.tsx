// @vitest-environment jsdom

import { createRoot } from 'react-dom/client'
import { act } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { VersionHistoryPreview } from './version-history-preview'

let root: ReturnType<typeof createRoot> | null = null
let host: HTMLDivElement | null = null

afterEach(() => {
  if (root) act(() => root?.unmount())
  host?.remove()
  root = null
  host = null
})

describe('VersionHistoryPreview', () => {
  it('renders a read-only sanitized Tiptap preview with adjacent changes', () => {
    host = document.createElement('div')
    document.body.append(host)
    root = createRoot(host)

    act(() => {
      root?.render(
        <VersionHistoryPreview
          content={'<p>Hello brave world</p><script>alert(1)</script>'}
          comparisonContent="<p>Hello world</p>"
        />,
      )
    })

    expect(host?.querySelector('.tiptap-editor')).not.toBeNull()
    expect(host?.querySelector('ins')?.textContent).toBe('brave')
    expect(host?.querySelector('script')).toBeNull()
  })

  it('renders rich content inside the styled Tiptap content surface', () => {
    host = document.createElement('div')
    document.body.append(host)
    root = createRoot(host)

    act(() => {
      root?.render(
        <VersionHistoryPreview content="<table><tbody><tr><th>Table</th></tr><tr><td>Faraz</td></tr></tbody></table>" />,
      )
    })

    expect(host?.querySelector('.tiptap-editor .tiptap table')).not.toBeNull()
  })
})
