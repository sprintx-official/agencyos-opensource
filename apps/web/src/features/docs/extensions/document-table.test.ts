// @vitest-environment jsdom

import { Editor, getSchema } from '@tiptap/core'
import Collaboration from '@tiptap/extension-collaboration'
import { columnResizingPluginKey } from '@tiptap/pm/tables'
import { prosemirrorJSONToYDoc } from '@tiptap/y-tiptap'
import type * as Y from 'yjs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createDocumentExtensions } from './document-editor-extensions'

const editors: Editor[] = []
const documents: Y.Doc[] = []
const content =
  '<table><tbody><tr><th><p>ID</p></th><th><p>Detail</p></th></tr><tr><td><p>A1</p></td><td><p>Long detail</p></td></tr></tbody></table>'

function createEditor(editable = false, html = content) {
  const element = document.body.appendChild(document.createElement('div'))
  const editor = new Editor({
    element,
    extensions: createDocumentExtensions(),
    content: html,
    editable,
  })
  editors.push(editor)
  return editor
}

function dragColumn(editor: Editor, endX: number) {
  const cell = editor.view.dom.querySelector('th')!
  vi.spyOn(cell, 'getBoundingClientRect').mockReturnValue({
    left: 0,
    right: 160,
    top: 0,
    bottom: 40,
    width: 160,
    height: 40,
    x: 0,
    y: 0,
    toJSON: () => ({}),
  })
  vi.spyOn(cell, 'offsetWidth', 'get').mockReturnValue(160)
  vi.spyOn(editor.view, 'posAtCoords').mockReturnValue({ pos: 3, inside: 2 })
  cell.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: 159, clientY: 20 }))
  const start = new MouseEvent('mousedown', { bubbles: true, cancelable: true, clientX: 159 })
  cell.dispatchEvent(start)
  document.body.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, clientX: endX }))
  return start
}

function firstColumnWidths(editor: Editor) {
  const table = editor.state.doc.firstChild!
  return Array.from(
    { length: table.childCount },
    (_, index) => table.child(index).firstChild!.attrs.colwidth,
  )
}

afterEach(() => {
  editors.splice(0).forEach((editor) => editor.destroy())
  documents.splice(0).forEach((document) => document.destroy())
  document.body.replaceChildren()
  vi.restoreAllMocks()
})

describe('document table column resizing', () => {
  it('resizes after initially read-only loading and preserves widths on HTML reload', () => {
    const editor = createEditor()
    editor.setEditable(true)
    const onUpdate = vi.fn()
    editor.on('update', onUpdate)

    expect(dragColumn(editor, 239).defaultPrevented).toBe(true)
    expect(firstColumnWidths(editor)).toEqual([[240], [240]])
    expect(editor.view.dom.querySelector('col')?.style.width).toBe('240px')
    expect(onUpdate).toHaveBeenCalled()
    expect(onUpdate.mock.lastCall?.[0].editor.getHTML()).toContain('colwidth="240"')

    const reloaded = createEditor(false, editor.getHTML())
    expect(firstColumnWidths(reloaded)).toEqual([[240], [240]])
    expect(reloaded.view.dom.querySelector('col')?.style.width).toBe('240px')
  })

  it('keeps the minimum width when dragging a column smaller', () => {
    const editor = createEditor(true)
    dragColumn(editor, -100)
    expect(firstColumnWidths(editor)).toEqual([[40], [40]])
  })

  it('shares resized widths through collaborative document content', () => {
    const source = createEditor()
    const shared = prosemirrorJSONToYDoc(
      getSchema(createDocumentExtensions()),
      source.getJSON(),
      'body',
    )
    documents.push(shared)
    function createCollaborator() {
      const element = document.body.appendChild(document.createElement('div'))
      const editor = new Editor({
        element,
        extensions: [
          ...createDocumentExtensions({ collaborative: true }),
          Collaboration.configure({ document: shared, field: 'body' }),
        ],
        editable: false,
      })
      editors.push(editor)
      return editor
    }
    const editor = createCollaborator()
    const peer = createCollaborator()
    editor.setEditable(true)

    dragColumn(editor, 239)

    expect(firstColumnWidths(peer)).toEqual([[240], [240]])
    expect(peer.view.dom.querySelector('col')?.style.width).toBe('240px')
  })

  it('does not resize read-only tables', () => {
    const editor = createEditor()
    const before = editor.getJSON()
    dragColumn(editor, 239)
    expect(editor.getJSON()).toEqual(before)
    expect(editor.view.dom.querySelector('.column-resize-handle')).toBeNull()
  })

  it('stops accepting new resize gestures when editing is disabled', () => {
    const editor = createEditor(true)
    dragColumn(editor, 239)
    editor.setEditable(false)
    const before = editor.getJSON()
    dragColumn(editor, 319)
    expect(editor.getJSON()).toEqual(before)
    expect(columnResizingPluginKey.getState(editor.state)?.dragging).toBeFalsy()
  })
})
