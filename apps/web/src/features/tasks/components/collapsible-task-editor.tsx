import { useEffect, useRef, useState } from 'react'
import { ChevronDown, ChevronUp } from 'lucide-react'

interface CollapsibleTaskEditorProps {
  children: React.ReactNode
  content: string
  label: string
  focused: boolean
  collapsedHeight: number
}

function hasLongEditorContent(content: string) {
  const text = content
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>|<\/li>|<\/h[1-6]>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .trim()
  const lines = text.split('\n').filter((line) => line.trim().length > 0)
  return text.length >= 260 || lines.length >= 5
}

export function CollapsibleTaskEditor({
  children,
  content,
  label,
  focused,
  collapsedHeight,
}: CollapsibleTaskEditorProps) {
  const contentRef = useRef<HTMLDivElement>(null)
  const [expanded, setExpanded] = useState(false)
  const [collapsible, setCollapsible] = useState(() => hasLongEditorContent(content))

  useEffect(() => {
    const element = contentRef.current
    if (!element || focused || expanded) return

    const measure = () => {
      setCollapsible(hasLongEditorContent(content) || element.scrollHeight > collapsedHeight + 1)
    }

    measure()
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
    observer?.observe(element)
    return () => observer?.disconnect()
  }, [collapsedHeight, content, expanded, focused])

  if (focused) return children

  return (
    <div
      data-editor-disclosure={label}
      className={collapsible && !expanded ? 'md:-mb-5' : undefined}
    >
      <div
        ref={contentRef}
        onFocusCapture={() => {
          if (collapsible) setExpanded(true)
        }}
        className="relative max-md:!max-h-none max-md:!overflow-visible"
        style={!expanded ? { maxHeight: collapsedHeight, overflow: 'hidden' } : undefined}
      >
        {children}
        {collapsible && !expanded ? (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 hidden h-16 items-center justify-center bg-gradient-to-t from-white via-white/95 to-transparent pt-3 md:flex">
            <button
              type="button"
              aria-label={`Expand ${label}`}
              aria-expanded="false"
              onClick={() => setExpanded(true)}
              className="pointer-events-auto inline-flex h-6 cursor-pointer items-center gap-1 rounded-md border border-border bg-white px-2.5 text-[11px] font-medium text-muted shadow-sm transition-colors hover:text-ink"
            >
              <ChevronDown className="size-3" />
              Expand
            </button>
          </div>
        ) : null}
      </div>
      {collapsible && expanded ? (
        <div className="mt-2 hidden justify-center md:flex">
          <button
            type="button"
            aria-label={`Collapse ${label}`}
            aria-expanded="true"
            onClick={() => setExpanded(false)}
            className="inline-flex h-6 cursor-pointer items-center gap-1 rounded-md border border-border bg-white px-2.5 text-[11px] font-medium text-muted shadow-sm transition-colors hover:text-ink"
          >
            <ChevronUp className="size-3" />
            Collapse
          </button>
        </div>
      ) : null}
    </div>
  )
}
