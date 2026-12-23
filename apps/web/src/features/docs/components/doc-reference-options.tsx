import { useLayoutEffect, useRef, useState } from 'react'
import type { Editor } from '@tiptap/core'
import { UserRound, File, CircleCheck } from 'lucide-react'
import { runDocumentSlashChain } from '../extensions/document-slash-history'
import { useDocReferenceOptions, type DocReferenceOption } from '../hooks/use-doc-reference-options'
import { documentSlashKey, type DocumentSlashState } from '../extensions/document-slash-extension'
import type { DocumentReferenceKind } from '../extensions/document-blocks'

export function DocReferenceOptions({
  editor,
  match,
  menuId,
}: {
  editor: Editor
  match: DocumentSlashState & { reference: DocumentReferenceKind }
  menuId: string
}) {
  const {
    data = [],
    isPending,
    isError,
    refetch,
  } = useDocReferenceOptions(match.reference, match.query)
  const [selection, setSelection] = useState({ query: match.query, index: 0 })
  const activeIndex =
    selection.query === match.query ? Math.min(selection.index, Math.max(0, data.length - 1)) : 0
  const list = useRef<HTMLDivElement>(null)
  const Icon =
    match.reference === 'person' ? UserRound : match.reference === 'task' ? CircleCheck : File

  function select(option: DocReferenceOption) {
    const current = documentSlashKey.getState(editor.state)
    if (!current || !editor.isEditable || current.reference !== match.reference) return
    runDocumentSlashChain(
      editor,
      editor.chain().insertContentAt({ from: current.from, to: current.to }, [
        {
          type: 'documentReference',
          attrs: { kind: match.reference, id: option.id, label: option.label },
        },
        { type: 'text', text: ' ' },
      ]),
    )
  }

  useLayoutEffect(() => {
    const storage = editor.storage.documentSlash
    const handle = (event: KeyboardEvent) => {
      if (event.isComposing || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey)
        return false
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        if (!isPending && data.length)
          setSelection({
            query: match.query,
            index: (activeIndex + (event.key === 'ArrowDown' ? 1 : -1) + data.length) % data.length,
          })
        return true
      }
      if (event.key === 'Enter' || event.key === 'Tab') {
        if (!isPending && !isError && data[activeIndex]) select(data[activeIndex])
        return true
      }
      return false
    }
    storage.onKeyDown = handle
    return () => {
      if (storage.onKeyDown === handle) storage.onKeyDown = null
    }
  })

  const activeOptionId = !isPending && !isError ? data[activeIndex]?.id : undefined
  useLayoutEffect(() => {
    if (!activeOptionId) {
      editor.view.dom.removeAttribute('aria-activedescendant')
      return
    }
    const activeId = `${menuId}-${activeIndex}`
    editor.view.dom.setAttribute('aria-activedescendant', activeId)
    list.current?.querySelector(`[id="${activeId}"]`)?.scrollIntoView?.({ block: 'nearest' })
  }, [editor, menuId, activeIndex, activeOptionId, match.query])

  return (
    <div ref={list}>
      <div className="doc-slash-group-title">
        Mention a{' '}
        {match.reference === 'person' ? 'Person' : match.reference === 'task' ? 'Task' : 'Page'}
      </div>
      {isPending ? (
        <p className="doc-slash-status" role="status">
          Searching…
        </p>
      ) : isError ? (
        <div className="doc-slash-status" role="alert">
          Couldn’t load results.{' '}
          <button type="button" onClick={() => void refetch()}>
            Retry
          </button>
        </div>
      ) : data.length === 0 ? (
        <p className="doc-slash-status" role="status">
          No results found
        </p>
      ) : (
        data.map((option, index) => (
          <button
            key={option.id}
            id={`${menuId}-${index}`}
            type="button"
            role="option"
            aria-selected={index === activeIndex}
            tabIndex={-1}
            className="doc-slash-option"
            onPointerMove={() => setSelection({ query: match.query, index })}
            onClick={() => select(option)}
          >
            <span className="doc-slash-icon">
              <Icon size={17} aria-hidden />
            </span>
            <span className="min-w-0 truncate">
              {option.label}
              {option.subtitle && (
                <small className="block truncate text-muted">{option.subtitle}</small>
              )}
            </span>
          </button>
        ))
      )}
    </div>
  )
}
