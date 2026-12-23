// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import type { HocuspocusProvider } from '@hocuspocus/provider'
import { getSchema } from '@tiptap/core'
import Highlight from '@tiptap/extension-highlight'
import Image from '@tiptap/extension-image'
import Link from '@tiptap/extension-link'
import TaskItem from '@tiptap/extension-task-item'
import TaskList from '@tiptap/extension-task-list'
import StarterKit from '@tiptap/starter-kit'
import { prosemirrorJSONToYDoc } from '@tiptap/y-tiptap'
import { Awareness } from 'y-protocols/awareness'
import * as Y from 'yjs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { RichEditor } from './rich-editor'
import { renderCollaborationCaret, renderCollaborationSelection } from './rich-editor-collaboration'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const containers: HTMLDivElement[] = []
const roots: Root[] = []

afterEach(async () => {
  for (const root of roots.splice(0)) await act(async () => root.unmount())
  for (const container of containers.splice(0)) container.remove()
})

const schema = getSchema([
  StarterKit.configure({ link: false }),
  Link.configure({ openOnClick: false }),
  Highlight,
  TaskList,
  TaskItem.configure({ nested: true }),
  Image.configure({ inline: true, allowBase64: true }),
])

function collaborativeDocument(text = 'Shared'): Y.Doc {
  return prosemirrorJSONToYDoc(
    schema,
    {
      type: 'doc',
      content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
    },
    'description',
  )
}

function provider(document: Y.Doc): HocuspocusProvider {
  const awareness = new Awareness(document)
  return { awareness } as HocuspocusProvider
}

function textNode(document: Y.Doc): Y.XmlText {
  const paragraph = document.getXmlFragment('description').get(0) as Y.XmlElement
  return paragraph.get(0) as Y.XmlText
}

describe('RichEditor', () => {
  it('does not report programmatic content synchronization as an edit', async () => {
    const container = document.createElement('div')
    document.body.appendChild(container)
    containers.push(container)
    const root = createRoot(container)
    roots.push(root)
    const onChange = vi.fn()

    await act(async () => {
      root.render(<RichEditor content="Legacy plain-text description" onChange={onChange} />)
    })

    expect(onChange).not.toHaveBeenCalled()
  })

  it('shows a loading skeleton instead of the editor while content is loading', async () => {
    const container = document.createElement('div')
    document.body.appendChild(container)
    containers.push(container)
    const root = createRoot(container)
    roots.push(root)
    const onChange = vi.fn()

    await act(async () => {
      root.render(<RichEditor content="Hidden while loading" onChange={onChange} loading />)
    })

    expect(container.querySelector('[role="status"]')).not.toBeNull()
    expect(container.querySelector('.ProseMirror')).toBeNull()
  })

  it('transitions from standalone to collaborative editing without crashing', async () => {
    const container = document.createElement('div')
    document.body.appendChild(container)
    containers.push(container)
    const root = createRoot(container)
    roots.push(root)
    const onChange = vi.fn()
    const sharedDocument = collaborativeDocument()

    await act(async () => {
      root.render(<RichEditor content="Standalone" onChange={onChange} />)
    })

    await act(async () => {
      root.render(
        <RichEditor
          content="Standalone"
          onChange={onChange}
          collaboration={{
            document: sharedDocument,
            field: 'description',
            provider: provider(sharedDocument),
            user: {
              id: 'user-1',
              name: 'First User',
              avatarUrl: null,
              color: '#DC2626',
            },
          }}
        />,
      )
    })

    expect(container.querySelector('.ProseMirror')?.innerHTML).toContain('Shared')
    expect(onChange).not.toHaveBeenCalled()
  })

  it('converges concurrent collaborative updates without invoking legacy onChange', async () => {
    const seed = collaborativeDocument()
    const seedUpdate = Y.encodeStateAsUpdate(seed)
    const documentA = new Y.Doc()
    const documentB = new Y.Doc()
    Y.applyUpdate(documentA, seedUpdate)
    Y.applyUpdate(documentB, seedUpdate)
    const providerA = provider(documentA)
    const providerB = provider(documentB)
    const updatesA: Uint8Array[] = []
    const updatesB: Uint8Array[] = []
    documentA.on('update', (update) => updatesA.push(update))
    documentB.on('update', (update) => updatesB.push(update))
    const onChangeA = vi.fn()
    const onChangeB = vi.fn()
    const containerA = document.createElement('div')
    const containerB = document.createElement('div')
    document.body.append(containerA, containerB)
    containers.push(containerA, containerB)
    const rootA = createRoot(containerA)
    const rootB = createRoot(containerB)
    roots.push(rootA, rootB)

    await act(async () => {
      rootA.render(
        <RichEditor
          content="Legacy A"
          onChange={onChangeA}
          collaboration={{
            document: documentA,
            field: 'description',
            provider: providerA,
            user: {
              id: 'user-1',
              name: 'First User',
              avatarUrl: null,
              color: '#DC2626',
            },
          }}
        />,
      )
      rootB.render(
        <RichEditor
          content="Legacy B"
          onChange={onChangeB}
          collaboration={{
            document: documentB,
            field: 'description',
            provider: providerB,
            user: {
              id: 'user-2',
              name: 'Second User',
              avatarUrl: null,
              color: '#2563EB',
            },
          }}
        />,
      )
    })
    updatesA.length = 0
    updatesB.length = 0

    act(() => {
      textNode(documentA).insert(textNode(documentA).length, ' Alpha')
      textNode(documentB).insert(textNode(documentB).length, ' Beta')
    })
    const concurrentA = updatesA.at(-1)
    const concurrentB = updatesB.at(-1)
    expect(concurrentA).toBeDefined()
    expect(concurrentB).toBeDefined()

    act(() => {
      Y.applyUpdate(documentA, concurrentB!)
      Y.applyUpdate(documentB, concurrentA!)
    })

    const htmlA = containerA.querySelector('.ProseMirror')?.innerHTML
    const htmlB = containerB.querySelector('.ProseMirror')?.innerHTML
    expect(htmlA).toBe(htmlB)
    expect(htmlA).toContain('Alpha')
    expect(htmlA).toContain('Beta')
    expect(onChangeA).not.toHaveBeenCalled()
    expect(onChangeB).not.toHaveBeenCalled()
  })

  it('renders remote collaborator caret and selection metadata', () => {
    const user = { name: 'Second User', color: '#2563EB' }
    const caret = renderCollaborationCaret(user)
    const selection = renderCollaborationSelection(user)

    expect(caret.className).toBe('collaboration-carets__caret')
    expect(caret.querySelector('.collaboration-carets__label')?.textContent).toBe('Second User')
    expect(caret.style.getPropertyValue('--collaborator-color')).toBe('#2563EB')
    expect(selection).toEqual({
      class: 'collaboration-carets__selection',
      style: '--collaborator-color: #2563EB; background-color: #2563EB33',
    })
  })
})
