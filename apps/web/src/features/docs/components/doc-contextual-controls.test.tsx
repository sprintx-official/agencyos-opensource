// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { Editor } from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'
import Highlight from '@tiptap/extension-highlight'
import { afterEach, expect, it, vi } from 'vitest'
import { DocEditorActions } from './doc-editor-actions'
import { DocEditorToolbar } from './doc-editor-toolbar'
import { shouldShowDocumentFormatting } from '../extensions/document-formatting-selection'
import { DocBlockContextMenu } from './doc-block-context-menu'
import { runDocumentBlockCommand } from '../extensions/document-slash-commands'
import { DocumentBlocks } from '../extensions/document-blocks'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
const roots: Root[] = []
const editors: Editor[] = []

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  for (const editor of editors.splice(0)) editor.destroy()
  document.body.replaceChildren()
})

function createEditor(content = '<p>Keep /important details</p>') {
  const element = document.body.appendChild(document.createElement('div'))
  const editor = new Editor({
    element,
    content,
    extensions: [StarterKit, Highlight, ...DocumentBlocks],
    editorProps: { handleScrollToSelection: () => true },
  })
  editors.push(editor)
  editor.commands.setTextSelection(6)
  return editor
}

function render(element: React.ReactNode) {
  const host = document.body.appendChild(document.createElement('div'))
  const root = createRoot(host)
  roots.push(root)
  act(() => root.render(element))
  return host
}

function button(host: HTMLElement, label: string) {
  const result = [...host.querySelectorAll<HTMLButtonElement>('button')].find(
    (item) => item.getAttribute('aria-label') === label || item.textContent?.trim() === label,
  )
  expect(result, label).toBeDefined()
  return result!
}

it('converts an existing block without deleting text or slash characters and supports undo', () => {
  const editor = createEditor()
  const before = editor.getHTML()
  expect(runDocumentBlockCommand(editor, 'heading-2')).toBe(true)
  expect(editor.state.doc.firstChild?.type.name).toBe('heading')
  expect(editor.state.doc.firstChild?.attrs.level).toBe(2)
  expect(editor.state.doc.textContent).toBe('Keep /important details')
  editor.commands.undo()
  expect(editor.getHTML()).toBe(before)
})

it('turns existing text into a toggle while retaining every character', () => {
  const editor = createEditor()
  expect(runDocumentBlockCommand(editor, 'toggle-list')).toBe(true)
  expect(editor.state.doc.firstChild?.firstChild?.textContent).toBe('Keep /important details')
})

it('rejects insertion-only commands and read-only conversions', () => {
  const editor = createEditor()
  const before = editor.getHTML()
  expect(runDocumentBlockCommand(editor, 'divider')).toBe(false)
  expect(runDocumentBlockCommand(editor, 'table')).toBe(false)
  editor.setEditable(false)
  expect(runDocumentBlockCommand(editor, 'heading-1')).toBe(false)
  expect(editor.getHTML()).toBe(before)
})

it('formats only the selected text and retains selection on pointer interaction', () => {
  const editor = createEditor('<p>Hello world</p>')
  editor.commands.setTextSelection({ from: 1, to: 6 })
  const host = render(
    <div data-bubble-host>
      <DocEditorToolbar editor={editor} />
    </div>,
  )
  const capture = vi.fn()
  host.querySelector('[data-bubble-host]')!.addEventListener('mousedown', capture, true)
  const bold = button(host, 'Bold')
  const mouse = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
  act(() => bold.dispatchEvent(mouse))
  expect(mouse.defaultPrevented).toBe(true)
  expect(capture).not.toHaveBeenCalled()
  act(() => bold.click())
  expect(editor.getHTML()).toBe('<p><strong>Hello</strong> world</p>')
  expect(bold.getAttribute('aria-pressed')).toBe('true')
  expect(host.textContent).not.toContain('H1')
})

const actions = { onCopy: vi.fn(), onPin: vi.fn(), onAddSubPage: vi.fn() }
const props = {
  docId: 'doc-1',
  isPinned: false,
  canEdit: true,
  copied: false,
  collaborationStatus: 'disabled' as const,
  collaborators: [],
  ...actions,
}

it('keeps document actions in overflow and invokes the existing callbacks', async () => {
  const host = render(<DocEditorActions {...props} />)
  expect(host.textContent).not.toContain('Copy')
  await act(async () => button(host, 'More document actions').click())
  act(() => button(host, 'Pin').click())
  expect(actions.onPin).toHaveBeenCalledWith('doc-1', true)
  expect(host.querySelector('[role="menu"]')).toBeNull()
})

it('keeps Copy and Share accessible to viewers while hiding editor-only actions', async () => {
  const onShareClick = vi.fn()
  const host = render(<DocEditorActions {...props} canEdit={false} onShareClick={onShareClick} />)
  act(() => button(host, 'Share').click())
  expect(onShareClick).toHaveBeenCalledOnce()
  await act(async () => button(host, 'More document actions').click())
  expect(host.textContent).not.toContain('Pin')
  expect(host.textContent).not.toContain('Add sub-page')
  act(() => button(host, 'Copy text').click())
  expect(actions.onCopy).toHaveBeenCalledOnce()
})

it('navigates overflow with arrow keys and returns focus on Escape', async () => {
  const host = render(<DocEditorActions {...props} />)
  const more = button(host, 'More document actions')
  await act(async () => {
    more.click()
  })
  await vi.waitFor(() => expect(document.activeElement?.textContent?.trim()).toBe('Copy text'))
  act(() =>
    document.activeElement?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'End', bubbles: true }),
    ),
  )
  expect(document.activeElement?.textContent?.trim()).toBe('Pin')
  act(() =>
    document.activeElement?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    ),
  )
  expect(host.querySelector('[role="menu"]')).toBeNull()
  expect(document.activeElement).toBe(more)
})

it('shows floating formatting only for focused editable text selections', () => {
  const editor = createEditor('<p>Hello world</p>')
  editor.view.dom.focus()
  expect(shouldShowDocumentFormatting(editor)).toBe(false)
  editor.commands.setTextSelection({ from: 1, to: 6 })
  expect(shouldShowDocumentFormatting(editor)).toBe(true)
  editor.commands.setCodeBlock()
  expect(shouldShowDocumentFormatting(editor)).toBe(false)
  editor.commands.setParagraph()
  editor.setEditable(false)
  expect(shouldShowDocumentFormatting(editor)).toBe(false)
})

it('keeps block options open while scrolling the menu and dismisses on page scroll', () => {
  const editor = createEditor()
  const onClose = vi.fn()
  render(<DocBlockContextMenu editor={editor} position={{ x: 10, y: 10 }} onClose={onClose} />)
  const menu = document.querySelector('[role="menu"]')!
  act(() => menu.dispatchEvent(new Event('scroll')))
  expect(onClose).not.toHaveBeenCalled()
  act(() => window.dispatchEvent(new Event('scroll')))
  expect(onClose).toHaveBeenCalledOnce()
})

it('switches selected text between a heading and normal text without losing content or marks', async () => {
  const editor = createEditor('<p><strong>Hello</strong> world</p>')
  editor.commands.setTextSelection({ from: 1, to: 6 })
  const host = render(<DocEditorToolbar editor={editor} />)
  await act(async () => button(host, 'Text style').click())
  act(() => button(host, 'Heading 2').click())
  expect(editor.state.doc.firstChild?.type.name).toBe('heading')
  expect(editor.state.doc.firstChild?.attrs.level).toBe(2)
  expect(editor.state.doc.firstChild?.textContent).toBe('Hello world')
  expect(editor.state.doc.firstChild?.firstChild?.marks[0]?.type.name).toBe('bold')
  expect(button(host, 'Text style').textContent).toBe('Heading 2')
  await act(async () => button(host, 'Text style').click())
  act(() => button(host, 'Normal text').click())
  expect(editor.state.doc.firstChild?.type.name).toBe('paragraph')
  expect(editor.state.doc.firstChild?.textContent).toBe('Hello world')
  act(() => editor.commands.undo())
  expect(editor.state.doc.firstChild?.type.name).toBe('heading')
})
