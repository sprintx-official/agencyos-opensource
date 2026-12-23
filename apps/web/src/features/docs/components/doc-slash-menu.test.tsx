// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { Editor } from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { DocSlashMenu } from './doc-slash-menu'
import { DocumentSlash, documentSlashKey } from '../extensions/document-slash-extension'
import { DocumentBlocks } from '../extensions/document-blocks'

let editor: Editor
let root: Root
let host: HTMLDivElement
let client: QueryClient
const requests = vi.hoisted(() => ({ get: vi.fn() }))
vi.mock('@/shared/lib/api', () => ({ api: { get: requests.get } }))
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

async function setup() {
  host = document.createElement('div')
  document.body.append(host)
  const element = document.createElement('div')
  host.append(element)
  editor = new Editor({ element, extensions: [StarterKit, ...DocumentBlocks, DocumentSlash] })
  root = createRoot(host.appendChild(document.createElement('div')))
  client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })
  await act(async () =>
    root.render(
      <QueryClientProvider client={client}>
        <DocSlashMenu editor={editor} />
      </QueryClientProvider>,
    ),
  )
  await act(async () => {
    editor.commands.setTextSelection(1)
    editor.view.someProp('handleTextInput', (handle) =>
      handle(editor.view, 1, 1, '/', () => editor.state.tr.insertText('/')),
    )
  })
}

async function key(value: string) {
  await act(async () => {
    editor.view.someProp('handleKeyDown', (handle) =>
      handle(editor.view, new KeyboardEvent('keydown', { key: value })),
    )
  })
}

describe('document slash menu', () => {
  afterEach(async () => {
    if (root) await act(async () => root.unmount())
    editor?.destroy()
    host?.remove()
    client?.clear()
    vi.resetAllMocks()
  })

  it('renders grouped text and inline options and selects using editor-local arrow keys', async () => {
    await setup()
    expect(document.querySelector('[role="listbox"]')).not.toBeNull()
    expect(document.querySelector('[role="option"][aria-selected="true"]')?.textContent).toBe(
      'Normal text',
    )
    await key('ArrowDown')
    expect(document.querySelector('[role="option"][aria-selected="true"]')?.textContent).toBe(
      'Heading 1',
    )
    await key('Enter')
    expect(editor.isActive('heading', { level: 1 })).toBe(true)
    expect(editor.state.doc.textContent).toBe('')
    expect(document.querySelector('[role="listbox"]')).toBeNull()
  })

  it('filters to a single column, resets keyboard selection, and Escape preserves query text', async () => {
    await setup()
    await key('ArrowDown')
    await act(async () => editor.commands.insertContent('code'))
    expect(document.querySelectorAll('[role="option"]')).toHaveLength(1)
    expect(document.querySelector('[role="option"][aria-selected="true"]')?.textContent).toBe(
      'Code block',
    )
    await key('Escape')
    expect(editor.getText()).toBe('/code')
    expect(document.querySelector('[role="listbox"]')).toBeNull()
  })

  it('dismisses on an outside pointer without consuming the slash', async () => {
    await setup()
    await act(async () => document.body.dispatchEvent(new Event('pointerdown', { bubbles: true })))
    expect(documentSlashKey.getState(editor.state)).toBeNull()
    expect(editor.getText()).toBe('/')
  })

  it('keeps the caret while clicking an option', async () => {
    await setup()
    const option = [...document.querySelectorAll<HTMLButtonElement>('[role="option"]')].find(
      (button) => button.textContent === 'Heading 4',
    )!
    await act(async () => option.click())
    expect(editor.isActive('heading', { level: 4 })).toBe(true)
    expect(editor.state.doc.textContent).toBe('')
  })

  it('inserts a searched task reference and preserves it when HTML is reloaded', async () => {
    requests.get.mockResolvedValue({
      data: {
        data: [
          {
            id: 'task-1',
            title: 'Ship release',
            status: 'TODO',
            assignedTo: null,
            project: { id: 'project-1', name: 'Agency' },
          },
        ],
      },
    })
    await setup()
    const command = [...document.querySelectorAll<HTMLButtonElement>('[role="option"]')].find(
      (button) => button.textContent === 'Mention a Task',
    )!
    await act(async () => command.click())
    await act(async () => new Promise((resolve) => setTimeout(resolve, 20)))
    expect(documentSlashKey.getState(editor.state)?.reference).toBe('task')
    expect(document.querySelector('[role="option"]')?.textContent).toContain('Ship release')
    await key('Enter')
    const html = editor.getHTML()
    expect(html).toContain('data-reference-id="task-1"')
    expect(html).toContain('href="/tasks/task-1"')
    expect(editor.state.doc.textContent).not.toContain('/')
    await act(async () => editor.commands.setContent(html))
    const node = editor.state.doc.firstChild?.firstChild
    expect(node?.type.name).toBe('documentReference')
    expect(node?.attrs.label).toBe('Ship release')
  })

  it('does not insert stale results while a reference search is pending', async () => {
    requests.get.mockResolvedValue({
      data: {
        data: [
          { id: 'doc-1', title: 'Existing page', updatedAt: '2026-10-02T00:00:00Z', project: null },
        ],
      },
    })
    await setup()
    const command = [...document.querySelectorAll<HTMLButtonElement>('[role="option"]')].find(
      (button) => button.textContent === 'Mention a Page',
    )!
    await act(async () => command.click())
    await act(async () => new Promise((resolve) => setTimeout(resolve, 20)))
    requests.get.mockImplementation(() => new Promise(() => {}))
    await act(async () => editor.commands.insertContent('new'))
    await key('Enter')
    expect(editor.state.doc.textContent).toBe('/new')
    expect(document.querySelector('[role="status"]')?.textContent).toBe('Searching…')
    await key('Escape')
    expect(document.querySelector('[role="listbox"]')).toBeNull()
  })

  it('shows a retry action when reference loading fails', async () => {
    requests.get.mockRejectedValue(new Error('Unavailable'))
    await setup()
    const command = [...document.querySelectorAll<HTMLButtonElement>('[role="option"]')].find(
      (button) => button.textContent === 'Mention a Person',
    )!
    await act(async () => command.click())
    await act(async () => new Promise((resolve) => setTimeout(resolve, 20)))
    expect(document.querySelector('[role="alert"]')?.textContent).toContain(
      'Couldn’t load results.',
    )
    expect(document.querySelector('[role="alert"] button')?.textContent).toBe('Retry')
    await key('Enter')
    expect(editor.state.doc.textContent).toBe('/')
  })

  it('does not pull the menu back to the active option during manual scrolling', async () => {
    const scroll = vi.fn()
    Object.defineProperty(Element.prototype, 'scrollIntoView', {
      configurable: true,
      value: scroll,
    })
    try {
      await setup()
      const calls = scroll.mock.calls.length
      await act(async () => document.dispatchEvent(new Event('scroll')))
      expect(scroll).toHaveBeenCalledTimes(calls)
      await key('ArrowDown')
      expect(scroll.mock.calls.length).toBeGreaterThan(calls)
    } finally {
      Reflect.deleteProperty(Element.prototype, 'scrollIntoView')
    }
  })
})
