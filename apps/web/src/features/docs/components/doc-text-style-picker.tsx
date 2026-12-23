import { useRef, useState } from 'react'
import { useEditorState, type Editor } from '@tiptap/react'
import { ChevronDown } from 'lucide-react'
import { Popover } from '@/shared/components/popover'
import { DocMenu } from './doc-menu'
import { DocBlockOptions } from './doc-block-options'

export function DocTextStylePicker({ editor }: { editor: Editor }) {
  const [open, setOpen] = useState(false)
  const anchor = useRef<HTMLButtonElement>(null)
  const label = useEditorState({
    editor,
    selector: ({ editor: ed }) => {
      if (ed.isDestroyed) return 'Text'
      for (let level = 1; level <= 4; level++) {
        if (ed.isActive('heading', { level })) return `Heading ${level}`
      }
      if (ed.isActive('taskList')) return 'Checklist'
      if (ed.isActive('bulletList')) return 'Bulleted list'
      if (ed.isActive('orderedList')) return 'Numbered list'
      if (ed.isActive('toggleList')) return 'Toggle list'
      if (ed.isActive('banner')) return 'Banner'
      if (ed.isActive('blockquote')) return 'Quote'
      if (ed.isActive('pullQuote')) return 'Pull quote'
      return 'Text'
    },
  })
  const close = () => {
    setOpen(false)
    editor.commands.focus()
  }
  return (
    <>
      <button
        ref={anchor}
        type="button"
        aria-label="Text style"
        title="Text style"
        aria-haspopup="menu"
        aria-expanded={open}
        disabled={!editor.isEditable}
        onClick={() => setOpen((value) => !value)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown') {
            event.preventDefault()
            setOpen(true)
          }
        }}
        className="flex h-6 cursor-pointer items-center gap-1.5 rounded px-1.5 text-[11px] text-muted hover:bg-warm hover:text-ink focus-visible:ring-2 focus-visible:ring-ink/30"
      >
        {label}
        <ChevronDown size={11} strokeWidth={1.75} aria-hidden="true" />
      </button>
      {open && (
        <Popover anchorRef={anchor} open={open} onClose={() => setOpen(false)}>
          <div data-document-formatting="true">
            <DocMenu label="Text style" onClose={close}>
              <DocBlockOptions editor={editor} onSelect={close} />
            </DocMenu>
          </div>
        </Popover>
      )}
    </>
  )
}
