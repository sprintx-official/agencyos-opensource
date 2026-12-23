// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { Editor, getSchema } from '@tiptap/core'
import { EditorView } from '@tiptap/pm/view'
import { prosemirrorJSONToYDoc } from '@tiptap/y-tiptap'
import { Awareness } from 'y-protocols/awareness'
import type { HocuspocusProvider } from '@hocuspocus/provider'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DocumentRichEditor } from './document-rich-editor'
import { createDocumentExtensions } from '../extensions/document-editor-extensions'
import { runDocumentCommand } from '../extensions/document-slash-commands'

vi.mock('@/shared/components/popover', () => ({ Popover: () => null }))
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
let root: Root | null = null
const editors: Editor[] = []
const awarenessInstances: Awareness[] = []

afterEach(async () => {
  if (root) await act(async () => root?.unmount())
  root = null
  editors.splice(0).forEach((editor) => editor.destroy())
  awarenessInstances.splice(0).forEach((awareness) => {
    awareness.destroy()
    awareness.doc.destroy()
  })
  document.body.replaceChildren()
  vi.restoreAllMocks()
})

describe('DocumentRichEditor', () => {
  it('opens table controls and extra actions from a cell border', async () => {
    const container = document.body.appendChild(document.createElement('div'))
    root = createRoot(container)
    const onHistory = vi.fn()
    await act(async () =>
      root?.render(
        <DocumentRichEditor
          content="<table><tbody><tr><td><p>Cell</p></td></tr></tbody></table>"
          onChange={vi.fn()}
          contextMenuActions={[{ label: 'Description history', onSelect: onHistory }]}
        />,
      ),
    )
    vi.spyOn(EditorView.prototype, 'posAtCoords').mockReturnValue(null)
    const cell = container.querySelector('td')!
    act(() =>
      cell.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })),
    )
    expect(document.querySelector('[role="menu"]')?.textContent).toContain('Add row above')
    const history = [...document.querySelectorAll('button')].find(
      (button) => button.textContent === 'Description history',
    )!
    act(() => history.click())
    expect(onHistory).toHaveBeenCalledOnce()
    expect(document.querySelector('[role="menu"]')).toBeNull()
  })

  it('switches to collaboration with document blocks without emitting legacy saves', async () => {
    const shared = prosemirrorJSONToYDoc(
      getSchema(createDocumentExtensions()),
      {
        type: 'doc',
        content: [
          { type: 'paragraph', content: [{ type: 'text', text: 'Shared context' }] },
          {
            type: 'banner',
            attrs: { color: 'blue' },
            content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Shared notice' }] }],
          },
        ],
      },
      'description',
    )
    const awareness = new Awareness(shared)
    awarenessInstances.push(awareness)
    const container = document.body.appendChild(document.createElement('div'))
    root = createRoot(container)
    const onChange = vi.fn()
    await act(async () =>
      root?.render(<DocumentRichEditor content="<p>Local content</p>" onChange={onChange} />),
    )
    await act(async () =>
      root?.render(
        <DocumentRichEditor
          content="<p>Local content</p>"
          onChange={onChange}
          collaboration={{
            document: shared,
            field: 'description',
            provider: { awareness } as HocuspocusProvider,
            user: { id: 'user-1', name: 'Editor', avatarUrl: null, color: '#2563EB' },
          }}
        />,
      ),
    )
    expect(container.querySelector('[data-banner]')?.textContent).toBe('Shared notice')
    expect(container.querySelector('.ProseMirror')?.textContent).not.toContain('Local content')
    expect(onChange).not.toHaveBeenCalled()
    await act(async () =>
      root?.render(
        <DocumentRichEditor
          content="<p>Local content</p>"
          onChange={onChange}
          editable={false}
          collaboration={{
            document: shared,
            field: 'description',
            provider: { awareness } as HocuspocusProvider,
            user: { id: 'user-1', name: 'Editor', avatarUrl: null, color: '#2563EB' },
          }}
        />,
      ),
    )
    expect(container.querySelector('.ProseMirror')?.getAttribute('contenteditable')).toBe('false')
    expect(document.querySelector('[data-document-formatting]')).toBeNull()
  })

  it('keeps document blocks and colors without a top toolbar or save on initialization', async () => {
    const onChange = vi.fn()
    const container = document.createElement('div')
    document.body.append(container)
    root = createRoot(container)
    await act(async () =>
      root?.render(
        <DocumentRichEditor
          content={
            '<h4>Scope</h4><p><span style="color: #ff0000">Red</span></p><table><tbody><tr><td><p>Cell</p></td></tr></tbody></table><details data-toggle-list><summary>More</summary><div data-toggle-content><p>Details</p></div></details><blockquote data-pull-quote><p>Quote</p></blockquote>'
          }
          onChange={onChange}
        />,
      ),
    )
    expect(container.querySelector('[data-rich-editor-toolbar]')).toBeNull()
    expect(container.querySelector('h4')?.textContent).toBe('Scope')
    expect(container.querySelector('td')?.textContent).toBe('Cell')
    expect(container.querySelector('[data-toggle-content]')?.textContent).toBe('Details')
    expect(container.querySelector('[data-pull-quote]')?.textContent).toBe('Quote')
    expect(container.querySelector('span[style]')?.getAttribute('style')).toContain('color')
    expect(onChange).not.toHaveBeenCalled()
  })

  it('uses document slash commands for tables and preserves them after HTML reload', () => {
    const editor = new Editor({ extensions: createDocumentExtensions(), content: '<p>/table</p>' })
    editors.push(editor)
    expect(runDocumentCommand(editor, 'table', { from: 1, to: 7 })).toBe(true)
    expect(editor.getHTML()).toContain('<table')
    const reloaded = new Editor({
      extensions: createDocumentExtensions(),
      content: editor.getHTML(),
    })
    editors.push(reloaded)
    expect(reloaded.getJSON()).toEqual(editor.getJSON())
    editor.commands.undo()
    expect(editor.getText()).toBe('/table')
  })

  it('leaves read-only content selectable without editing menus', async () => {
    const container = document.createElement('div')
    document.body.append(container)
    root = createRoot(container)
    await act(async () =>
      root?.render(
        <DocumentRichEditor content="<p>Read only</p>" onChange={vi.fn()} editable={false} />,
      ),
    )
    const body = container.querySelector('.ProseMirror')!
    expect(body.getAttribute('contenteditable')).toBe('false')
    const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true })
    act(() => body.dispatchEvent(event))
    expect(event.defaultPrevented).toBe(false)
    expect(document.querySelector('[role="menu"]')).toBeNull()
    expect(document.querySelector('[data-document-formatting]')).toBeNull()
  })
})
