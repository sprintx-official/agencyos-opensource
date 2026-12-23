import { useRef, useState } from 'react'
import type { Editor } from '@tiptap/react'
import { Popover } from '@/shared/components/popover'
import { TEXT_COLORS } from '../extensions/text-colors'

interface DocTextColorPickerProps {
  editor: Editor
}

export function DocTextColorPicker({ editor }: DocTextColorPickerProps) {
  const [open, setOpen] = useState(false)
  const buttonRef = useRef<HTMLButtonElement>(null)

  const activeColor = (editor.getAttributes('textStyle').color ?? '') as string

  const apply = (value: string) => {
    editor.chain().focus().setColor(value).run()
    setOpen(false)
  }

  const clear = () => {
    editor.chain().focus().unsetColor().run()
    setOpen(false)
  }

  const indicator = activeColor || '#1a1a18'

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        title="Text color"
        aria-label="Text color"
        className="flex size-6 cursor-pointer flex-col items-center justify-center gap-0.5 rounded text-muted transition-colors hover:bg-surface hover:text-ink"
      >
        <span className="text-[11px] font-medium leading-none" style={{ color: indicator }}>
          A
        </span>
        <span className="block h-[2px] w-3 rounded" style={{ background: indicator }} />
      </button>
      <Popover
        anchorRef={buttonRef}
        open={open}
        onClose={() => setOpen(false)}
        side="bottom"
        align="start"
        offset={4}
      >
        <div className="rounded-lg border border-border bg-white p-2 shadow-md" role="menu">
          <div className="mb-1 px-1 text-[10px] font-medium uppercase tracking-wider text-muted">
            Text colors
          </div>
          <div className="flex items-center gap-1">
            {TEXT_COLORS.map((c) => {
              const isActive = activeColor === c.value
              return (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => apply(c.value)}
                  title={c.label}
                  aria-label={c.label}
                  className={`flex h-7 cursor-pointer w-7 items-center justify-center rounded text-xs font-bold transition-colors ${
                    isActive ? 'border-2 border-ink' : 'border border-border hover:border-ink/40'
                  }`}
                  style={{ color: c.value }}
                >
                  A
                </button>
              )
            })}
            <div className="mx-1 h-5 w-px bg-border" />
            <button
              type="button"
              onClick={clear}
              title="Default"
              aria-label="Default"
              className={`flex h-7 cursor-pointer w-7 items-center justify-center rounded text-xs font-bold text-ink transition-colors ${
                !activeColor ? 'border-2 border-ink' : 'border border-border hover:border-ink/40'
              }`}
            >
              A
            </button>
          </div>
        </div>
      </Popover>
    </>
  )
}
