// @vitest-environment jsdom

import { Editor } from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'
import TaskList from '@tiptap/extension-task-list'
import TaskItem from '@tiptap/extension-task-item'
import Collaboration from '@tiptap/extension-collaboration'
import * as Y from 'yjs'
import { afterEach, describe, expect, it } from 'vitest'
import { Banner } from './banner-extension'
import { DocumentSlash, documentSlashKey, dismissDocumentSlash } from './document-slash-extension'
import { DocumentBlocks } from './document-blocks'
import { filterDocumentCommands, runDocumentCommand } from './document-slash-commands'

let editor: Editor

function setup(content = '<p></p>') {
  editor = new Editor({
    element: document.createElement('div'),
    extensions: [
      StarterKit.configure({ trailingNode: false }),
      TaskList,
      TaskItem,
      Banner,
      ...DocumentBlocks,
      DocumentSlash,
    ],
    content,
  })
  editor.commands.setTextSelection(1)
  return editor
}

function type(text: string) {
  for (const char of text) {
    const { from, to } = editor.state.selection
    const handled = editor.view.someProp('handleTextInput', (handle) =>
      handle(editor.view, from, to, char, () => editor.state.tr.insertText(char, from, to)),
    )
    if (!handled) editor.commands.insertContent(char)
  }
}

function key(value: string) {
  const event = new KeyboardEvent('keydown', { key: value, bubbles: true })
  editor.view.someProp('handleKeyDown', (handle) => handle(editor.view, event))
}

describe('document slash commands', () => {
  afterEach(() => editor?.destroy())

  it('opens a local search chip and supports multiword queries without saving the placeholder', () => {
    setup()
    type('/normal text')
    expect(documentSlashKey.getState(editor.state)).toMatchObject({
      from: 1,
      to: 13,
      query: 'normal text',
    })
    expect(editor.view.dom.querySelector('.doc-slash-query')).not.toBeNull()
    expect(editor.getHTML()).toBe('<p>/normal text</p>')
    expect(filterDocumentCommands('normal text').map((command) => command.id)).toEqual([
      'paragraph',
    ])
  })

  it('leaves an unmatched query as ordinary text and does not reopen after more typing', () => {
    setup()
    type('/zzunknown')
    expect(documentSlashKey.getState(editor.state)).toBeNull()
    type(' heading')
    expect(documentSlashKey.getState(editor.state)).toBeNull()
    expect(editor.getText()).toBe('/zzunknown heading')
  })

  it('preserves text on Escape and stays dismissed until a new slash is typed', () => {
    setup()
    type('/head')
    key('Escape')
    type('ing')
    expect(documentSlashKey.getState(editor.state)).toBeNull()
    expect(editor.getText()).toBe('/heading')
    type(' /')
    expect(documentSlashKey.getState(editor.state)).toMatchObject({ query: '' })
  })

  it('starts a fresh command menu when another slash is typed during reference search', () => {
    setup()
    type('/')
    editor.view.dispatch(
      editor.state.tr.setMeta(documentSlashKey, { open: 1, reference: 'person' }),
    )
    type(' someone /')
    expect(documentSlashKey.getState(editor.state)).toEqual({
      from: 11,
      to: 12,
      query: '',
    })
  })

  it('ignores URL slashes, code blocks, inline code, and read-only documents', () => {
    setup('<p>https:</p>')
    editor.commands.setTextSelection(7)
    type('//')
    expect(documentSlashKey.getState(editor.state)).toBeNull()
    editor.commands.setContent('<pre><code></code></pre>')
    editor.commands.setTextSelection(1)
    type('/')
    expect(documentSlashKey.getState(editor.state)).toBeNull()
    editor.commands.setContent('<p></p>')
    editor.commands.setTextSelection(1)
    editor.commands.setMark('code')
    type('/')
    expect(documentSlashKey.getState(editor.state)).toBeNull()
    editor.commands.unsetMark('code')
    editor.setEditable(false)
    type('/')
    expect(documentSlashKey.getState(editor.state)).toBeNull()
  })

  it('closes when the caret leaves the range or the trigger is deleted', () => {
    setup()
    type('/head')
    editor.commands.setTextSelection(1)
    expect(documentSlashKey.getState(editor.state)).toBeNull()
    editor.commands.clearContent()
    type('/')
    editor.commands.deleteRange({ from: 1, to: 2 })
    expect(documentSlashKey.getState(editor.state)).toBeNull()
  })

  it('maps an active range through edits before it', () => {
    setup('<p>First</p><p></p>')
    editor.commands.setTextSelection(8)
    type('/heading')
    editor.view.dispatch(editor.state.tr.insertText('New ', 1))
    expect(documentSlashKey.getState(editor.state)).toMatchObject({ from: 12, to: 20 })
  })

  it('replaces only slash text, preserving surrounding content, and undo restores it', () => {
    setup('<p>Before  after</p>')
    editor.commands.setTextSelection(8)
    type('/heading')
    const match = documentSlashKey.getState(editor.state)!
    expect(runDocumentCommand(editor, 'heading-4', match)).toBe(true)
    expect(editor.getHTML()).toBe('<h4>Before after</h4>')
    expect(documentSlashKey.getState(editor.state)).toBeNull()
    editor.commands.undo()
    expect(editor.getHTML()).toContain('/heading')
  })

  it.each([
    ['checklist', 'taskList'],
    ['bullet-list', 'bulletList'],
    ['numbered-list', 'orderedList'],
    ['banner', 'banner'],
    ['code-block', 'codeBlock'],
    ['blockquote', 'blockquote'],
    ['pull-quote', 'pullQuote'],
    ['toggle-list', 'toggleList'],
  ])('converts a slash paragraph into %s', (id, node) => {
    setup()
    type('/')
    expect(runDocumentCommand(editor, id, documentSlashKey.getState(editor.state)!)).toBe(true)
    expect(editor.isActive(node)).toBe(true)
    expect(editor.getText()).not.toContain('/')
  })

  it('returns to normal text after Enter at the end of a heading', () => {
    setup('<h2>Title</h2>')
    editor.commands.setTextSelection(6)
    key('Enter')
    expect(editor.getHTML()).toBe('<h2>Title</h2><p></p>')
  })

  it('dismissal is local and does not mutate document content', () => {
    setup()
    type('/')
    const before = editor.getJSON()
    dismissDocumentSlash(editor)
    expect(editor.getJSON()).toEqual(before)
    expect(documentSlashKey.getState(editor.state)).toBeNull()
  })

  it('clears the visible snapshot when editing permission is removed', () => {
    setup()
    type('/')
    editor.setEditable(false, false)
    expect(editor.storage.documentSlash.snapshot).toBeNull()
  })

  it('collapses toggle content without writing disclosure UI to saved HTML', () => {
    setup()
    type('/')
    runDocumentCommand(editor, 'toggle-list', documentSlashKey.getState(editor.state)!)
    const before = editor.getHTML()
    const details = editor.view.dom.querySelector('details')!
    const button = editor.view.dom.querySelector<HTMLButtonElement>('[data-toggle-control]')!
    expect(button).not.toBeNull()
    button.click()
    expect(details.open).toBe(false)
    expect(editor.getHTML()).toBe(before)
  })

  it('preserves a toggle when converting its title and can format its body', () => {
    setup(
      '<details data-toggle-list="" open=""><summary>Title </summary><div data-toggle-content=""><p>Body </p></div></details>',
    )
    editor.commands.setTextSelection(8)
    type('/heading')
    const before = editor.getHTML()
    const result = runDocumentCommand(editor, 'heading-2', documentSlashKey.getState(editor.state)!)
    expect(result).toBe(false)
    expect(editor.getHTML()).toBe(before)
  })

  it('blocks a new slash while editing a link', () => {
    setup('<p><a href="https://example.com">link </a></p>')
    editor.commands.setTextSelection(5)
    type(' /')
    expect(documentSlashKey.getState(editor.state)).toBeNull()
  })

  it('undoes a format conversion separately from typing in a collaborative document', () => {
    const document = new Y.Doc()
    editor = new Editor({
      element: window.document.createElement('div'),
      extensions: [
        StarterKit.configure({ undoRedo: false, trailingNode: false }),
        DocumentSlash,
        Collaboration.configure({ document, field: 'body' }),
      ],
    })
    editor.commands.setTextSelection(1)
    type('/heading')
    runDocumentCommand(editor, 'heading-2', documentSlashKey.getState(editor.state)!)
    editor.commands.undo()
    expect(editor.getHTML()).toBe('<p>/heading</p>')
  })
})
