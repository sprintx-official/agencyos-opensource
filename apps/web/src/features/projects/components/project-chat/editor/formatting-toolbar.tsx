import { useEffect, useReducer, useRef, useState, type FormEvent, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import type { ChatEditorHandle, FormatAction } from './chat-editor'

interface FormattingToolbarProps {
  editorRef: RefObject<ChatEditorHandle | null>
  disabled?: boolean
  barContainer?: HTMLElement | null
}

interface Item {
  action: FormatAction
  label: string
  shortcut?: string
  icon: React.ReactNode
}

const I = ({ d }: { d: string }) => (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d={d} />
  </svg>
)

const Glyph = ({ text, italic }: { text: string; italic?: boolean }) => (
  <span className={`text-[13px] font-semibold leading-none ${italic ? 'italic' : ''}`}>{text}</span>
)

const ITEMS: Item[] = [
  { action: 'heading2', label: 'Large heading', icon: <Glyph text="H2" /> },
  { action: 'heading3', label: 'Small heading', icon: <Glyph text="H3" /> },
  { action: 'bold', label: 'Bold', shortcut: '⌘B', icon: <Glyph text="B" /> },
  { action: 'italic', label: 'Italic', shortcut: '⌘I', icon: <Glyph text="I" italic /> },
  {
    action: 'strike',
    label: 'Strikethrough',
    icon: <span className="text-[13px] font-semibold leading-none line-through">S</span>,
  },
  {
    action: 'code',
    label: 'Inline code',
    icon: <I d="M16 18l6-6-6-6M8 6l-6 6 6 6" />,
  },
  {
    action: 'bulletList',
    label: 'Bulleted list',
    icon: <I d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />,
  },
  {
    action: 'orderedList',
    label: 'Numbered list',
    icon: <I d="M10 6h11M10 12h11M10 18h11M4 6h1v4M4 10h2M6 16H4l2 2-2 2h2" />,
  },
  {
    action: 'blockquote',
    label: 'Quote',
    icon: <I d="M7 8h6v6a4 4 0 01-4 4M16 8h2v6a4 4 0 01-4 4" />,
  },
  {
    action: 'codeBlock',
    label: 'Code block',
    icon: (
      <I d="M3 5a2 2 0 012-2h14a2 2 0 012 2v14a2 2 0 01-2 2H5a2 2 0 01-2-2V5zM9 9l-2 3 2 3m6-6l2 3-2 3" />
    ),
  },
]

export function FormattingToolbar({ editorRef, disabled, barContainer }: FormattingToolbarProps) {
  const [, forceRender] = useReducer((n: number) => n + 1, 0)
  const [expanded, setExpanded] = useState(false)
  const [editingLink, setEditingLink] = useState(false)
  const [linkValue, setLinkValue] = useState('')
  const linkInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const unsubscribe = editorRef.current?.subscribe(() => forceRender())
    return () => unsubscribe?.()
  }, [editorRef])

  const anyActive = ITEMS.some((item) => editorRef.current?.isFormatActive(item.action) ?? false)

  const openLinkEditor = () => {
    setLinkValue(editorRef.current?.getActiveLink() ?? '')
    setEditingLink(true)
    requestAnimationFrame(() => linkInputRef.current?.focus())
  }

  const applyLink = (event: FormEvent) => {
    event.preventDefault()
    editorRef.current?.setLink(linkValue.trim() || null)
    setEditingLink(false)
  }

  const buttons = (
    <>
      {ITEMS.map((item) => {
        const active = editorRef.current?.isFormatActive(item.action) ?? false
        return (
          <button
            key={item.action}
            type="button"
            disabled={disabled || !expanded}
            tabIndex={expanded ? 0 : -1}
            aria-pressed={active}
            aria-label={item.label}
            title={item.shortcut ? `${item.label} (${item.shortcut})` : item.label}
            onMouseDown={(e) => {
              // Keep the editor selection — buttons would otherwise steal focus.
              e.preventDefault()
            }}
            onClick={() => editorRef.current?.toggleFormat(item.action)}
            className={`flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md transition-colors ${
              active ? 'bg-surface text-ink' : 'text-muted hover:text-ink hover:bg-surface'
            } disabled:cursor-default disabled:opacity-40`}
          >
            {item.icon}
          </button>
        )
      })}
      <button
        type="button"
        disabled={disabled || !expanded}
        tabIndex={expanded ? 0 : -1}
        aria-pressed={Boolean(editorRef.current?.getActiveLink())}
        aria-label="Add link"
        title="Add link"
        onMouseDown={(event) => event.preventDefault()}
        onClick={openLinkEditor}
        className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted transition-colors hover:bg-surface hover:text-ink disabled:cursor-default disabled:opacity-40"
      >
        <I d="M10 13a5 5 0 007.54.54l2-2a5 5 0 00-7.07-7.07l-1.15 1.14M14 11a5 5 0 00-7.54-.54l-2 2a5 5 0 007.07 7.07l1.14-1.14" />
      </button>
      {editingLink && expanded && (
        <form onSubmit={applyLink} className="flex items-center gap-1 pl-1">
          <input
            ref={linkInputRef}
            type="url"
            value={linkValue}
            onChange={(event) => setLinkValue(event.target.value)}
            placeholder="https://example.com"
            aria-label="Link URL"
            className="h-7 w-40 rounded-md border border-border bg-white px-2 text-xs text-ink outline-none focus:border-ink/30"
          />
          <button
            type="submit"
            className="h-7 cursor-pointer rounded-md bg-ink px-2 text-[11px] font-medium text-white"
          >
            Apply
          </button>
          {editorRef.current?.getActiveLink() && (
            <button
              type="button"
              onClick={() => {
                editorRef.current?.setLink(null)
                setEditingLink(false)
              }}
              className="h-7 cursor-pointer px-1.5 text-[11px] text-muted hover:text-ink"
            >
              Remove
            </button>
          )}
        </form>
      )}
    </>
  )

  const toggle = (
    <button
      type="button"
      disabled={disabled}
      aria-pressed={expanded}
      aria-label="Formatting"
      title="Formatting"
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => setExpanded((v) => !v)}
      className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-md transition-colors ${
        expanded || anyActive ? 'bg-surface text-ink' : 'text-muted hover:text-ink hover:bg-surface'
      } disabled:cursor-default disabled:opacity-40`}
    >
      <span className="text-[13px] font-semibold leading-none">Aa</span>
    </button>
  )

  if (barContainer !== undefined) {
    return (
      <>
        {toggle}
        {expanded &&
          barContainer &&
          createPortal(
            <div className="flex flex-wrap items-center gap-0.5 border-b border-border/60 px-2 py-1">
              {buttons}
            </div>,
            barContainer,
          )}
      </>
    )
  }

  return (
    <div className="flex items-center gap-0.5">
      {toggle}
      {/* Buttons stay mounted so the wrapper can transition max-width/opacity on
          both open and close; overflow-hidden clips them while collapsed. */}
      <div
        aria-hidden={!expanded}
        className={`flex items-center gap-0.5 overflow-hidden transition-all duration-200 ease-out motion-reduce:transition-none ${
          expanded ? 'max-w-[42rem] opacity-100' : 'max-w-0 opacity-0'
        }`}
      >
        {buttons}
      </div>
    </div>
  )
}
