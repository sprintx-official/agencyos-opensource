import { useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useModalPortal } from '@/shared/components/modal'
import type { Editor } from '@tiptap/core'
import { runDocumentSlashChain } from '../extensions/document-slash-history'
import { DocReferenceOptions } from './doc-reference-options'
import { useDocSlashPosition } from '../hooks/use-doc-slash-position'
import {
  filterDocumentCommands,
  runDocumentCommand,
  type DocumentCommand,
} from '../extensions/document-slash-commands'
import {
  dismissDocumentSlash,
  documentSlashKey,
  type DocumentSlashState,
} from '../extensions/document-slash-extension'
import type { DocumentReferenceKind } from '../extensions/document-blocks'
import './doc-slash-menu.css'

function SlashSession({ editor, match }: { editor: Editor; match: DocumentSlashState }) {
  const createPortal = useModalPortal(() => {
    dismissDocumentSlash(editor)
  })
  const menuId = useId().replaceAll(':', '')
  const menu = useRef<HTMLDivElement>(null)
  const [selection, setSelection] = useState({ query: match.query, index: 0 })
  const commands = filterDocumentCommands(match.query)
  const activeIndex =
    selection.query === match.query ? Math.min(selection.index, commands.length - 1) : 0
  const compact = !!match.query || !!match.reference
  const style = useDocSlashPosition(editor, match, menu, compact)
  const activeId = `${menuId}-${commands[activeIndex]?.id}`

  function select(command: DocumentCommand) {
    const current = documentSlashKey.getState(editor.state)
    if (!current || !editor.isEditable) return
    if (command.id.startsWith('mention-')) {
      const reference = command.id.slice(8) as DocumentReferenceKind
      runDocumentSlashChain(
        editor,
        editor
          .chain()
          .insertContentAt({ from: current.from, to: current.to }, '/')
          .command(({ tr }) => {
            tr.setMeta(documentSlashKey, { open: current.from, reference })
            return true
          }),
      )
      return
    }
    runDocumentCommand(editor, command.id, current)
  }

  useLayoutEffect(() => {
    if (match.reference) return
    const storage = editor.storage.documentSlash
    const handle = (event: KeyboardEvent) => {
      if (event.isComposing || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey)
        return false
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        setSelection({
          query: match.query,
          index:
            (activeIndex + (event.key === 'ArrowDown' ? 1 : -1) + commands.length) %
            commands.length,
        })
        return true
      }
      if (!compact && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
        const active = commands[activeIndex]
        const column = event.key === 'ArrowLeft' ? 0 : 1
        const currentColumn = commands.filter(
          (item) => item.group === active.group && item.column === active.column,
        )
        const nextColumn = commands.filter(
          (item) => item.group === active.group && item.column === column,
        )
        const row = currentColumn.findIndex((item) => item.id === active.id)
        const next = nextColumn[Math.min(row, nextColumn.length - 1)]
        if (next) setSelection({ query: match.query, index: commands.indexOf(next) })
        return true
      }
      if (event.key === 'Enter' || event.key === 'Tab') {
        if (commands[activeIndex]) select(commands[activeIndex])
        return true
      }
      return false
    }
    storage.onKeyDown = handle
    return () => {
      if (storage.onKeyDown === handle) storage.onKeyDown = null
    }
  })

  useLayoutEffect(() => {
    if (match.reference) return
    editor.view.dom.setAttribute('aria-activedescendant', activeId)
    menu.current?.querySelector(`[id="${activeId}"]`)?.scrollIntoView?.({ block: 'nearest' })
  }, [editor, activeId, match.query, match.reference])

  useLayoutEffect(() => {
    const dom = editor.view.dom
    dom.setAttribute('aria-controls', menuId)
    dom.setAttribute('aria-expanded', 'true')
    function outside(event: PointerEvent) {
      if (!menu.current?.contains(event.target as Node)) dismissDocumentSlash(editor)
    }
    document.addEventListener('pointerdown', outside, true)
    return () => {
      document.removeEventListener('pointerdown', outside, true)
      dom.removeAttribute('aria-controls')
      dom.removeAttribute('aria-expanded')
      dom.removeAttribute('aria-activedescendant')
    }
  }, [editor, menuId])

  function option(command: DocumentCommand) {
    const Icon = command.icon
    const index = commands.indexOf(command)
    return (
      <button
        key={command.id}
        id={`${menuId}-${command.id}`}
        role="option"
        type="button"
        aria-selected={index === activeIndex}
        tabIndex={-1}
        className="doc-slash-option"
        onPointerMove={() => setSelection({ query: match.query, index })}
        onClick={() => select(command)}
      >
        <span className="doc-slash-icon">
          <Icon size={17} strokeWidth={1.7} aria-hidden />
        </span>
        <span>{command.label}</span>
      </button>
    )
  }

  return createPortal(
    <div
      ref={menu}
      id={menuId}
      role="listbox"
      aria-label="Document slash commands"
      className={`doc-slash-menu${compact ? ' is-compact' : ''}`}
      style={style}
      onPointerDown={(event) => event.preventDefault()}
    >
      {match.reference ? (
        <DocReferenceOptions
          editor={editor}
          match={{ ...match, reference: match.reference }}
          menuId={menuId}
        />
      ) : (
        (['Text', 'Inline', 'Other'] as const).map((group) => {
          const items = commands.filter((command) => command.group === group)
          if (!items.length) return null
          return (
            <div key={group} role="group" aria-label={group}>
              <div className="doc-slash-group-title">{group}</div>
              {compact ? (
                items.map(option)
              ) : (
                <div className="doc-slash-columns">
                  {[0, 1].map((column) => (
                    <div key={column}>
                      {items.filter((item) => item.column === column).map(option)}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )
        })
      )}
    </div>,
    document.body,
  )
}

export function DocSlashMenu({ editor }: { editor: Editor | null }) {
  const storage = editor?.storage.documentSlash
  const match = useSyncExternalStore(
    (listener) => {
      storage?.listeners.add(listener)
      return () => {
        storage?.listeners.delete(listener)
      }
    },
    () => storage?.snapshot ?? null,
    () => null,
  )
  if (!editor || !match || !editor.isEditable) return null
  return (
    <SlashSession
      key={`${match.from}-${match.reference ?? 'commands'}`}
      editor={editor}
      match={match}
    />
  )
}
