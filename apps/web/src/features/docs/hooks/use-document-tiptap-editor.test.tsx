// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as Y from 'yjs'

const editorMocks = vi.hoisted(() => ({
  options: null as Record<string, unknown> | null,
  editor: {
    getHTML: vi.fn(() => '<p>Typed body</p>'),
    setEditable: vi.fn(),
    commands: {},
  },
}))

vi.mock('@tiptap/react', async (importOriginal) => {
  const original = await importOriginal<typeof import('@tiptap/react')>()
  return {
    ...original,
    useEditor: vi.fn((options: Record<string, unknown>) => {
      editorMocks.options = options
      return editorMocks.editor
    }),
  }
})

import { useDocumentTiptapEditor } from './use-document-tiptap-editor'

let root: Root | null = null
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

describe('useDocumentTiptapEditor', () => {
  afterEach(async () => {
    if (root) await act(async () => root?.unmount())
    root = null
    editorMocks.options = null
    vi.clearAllMocks()
  })

  it('does not emit REST body changes when collaboration owns the editor', async () => {
    const onBodyChange = vi.fn()
    root = createRoot(document.createElement('div'))
    function CollaborativeProbe() {
      useDocumentTiptapEditor({
        content: '<p>Initial</p>',
        editable: true,
        collaborationEnabled: true,
        collaboration: {
          document: new Y.Doc(),
          provider: {} as never,
          user: {
            id: 'user-1',
            name: 'First User',
            avatarUrl: null,
            color: '#2563EB',
          },
        },
        onBodyChange,
        onBodyActiveChange: vi.fn(),
        uploadImages: vi.fn(),
      })
      return null
    }
    await act(async () => root?.render(<CollaborativeProbe />))

    const options = editorMocks.options as {
      content?: string
      extensions: { name: string }[]
      onUpdate(input: { editor: typeof editorMocks.editor }): void
    }
    options.onUpdate({ editor: editorMocks.editor })

    expect(onBodyChange).not.toHaveBeenCalled()
    expect(options.content).toBeUndefined()
    expect(options.extensions.map((extension) => extension.name)).toContain('collaboration')
    expect(options.extensions.map((extension) => extension.name)).toContain('collaborationCaret')
  })

  it('emits body HTML through the legacy save path when collaboration is disabled', async () => {
    const onBodyChange = vi.fn()
    root = createRoot(document.createElement('div'))
    function LegacyProbe() {
      useDocumentTiptapEditor({
        content: '<p>Initial</p>',
        editable: true,
        collaborationEnabled: false,
        collaboration: null,
        onBodyChange,
        onBodyActiveChange: vi.fn(),
        uploadImages: vi.fn(),
      })
      return null
    }
    await act(async () => root?.render(<LegacyProbe />))

    const options = editorMocks.options as {
      content?: string
      onUpdate(input: { editor: typeof editorMocks.editor }): void
    }
    options.onUpdate({ editor: editorMocks.editor })

    expect(onBodyChange).toHaveBeenCalledWith('<p>Typed body</p>')
    expect(options.content).toBe('<p>Initial</p>')
  })

  it('publishes body focus and blur through collaboration awareness', async () => {
    const onBodyActiveChange = vi.fn()
    root = createRoot(document.createElement('div'))
    function FocusProbe() {
      useDocumentTiptapEditor({
        content: '',
        editable: true,
        collaborationEnabled: false,
        collaboration: null,
        onBodyChange: vi.fn(),
        onBodyActiveChange,
        uploadImages: vi.fn(),
      })
      return null
    }
    await act(async () => root?.render(<FocusProbe />))

    const options = editorMocks.options as { onFocus(): void; onBlur(): void }
    options.onFocus()
    options.onBlur()

    expect(onBodyActiveChange.mock.calls).toEqual([[true], [false]])
  })
})
