import { useEditorState, type Editor } from '@tiptap/react'
import { Bold, Italic, Strikethrough, Code, Highlighter } from 'lucide-react'
import { DocTextColorPicker } from './doc-text-color-picker'
import { DocTextStylePicker } from './doc-text-style-picker'

export function DocEditorToolbar({ editor }: { editor: Editor | null }) {
  const state = useEditorState({
    editor,
    selector: ({ editor: ed }) =>
      ed && !ed.isDestroyed
        ? {
            bold: ed.isActive('bold'),
            italic: ed.isActive('italic'),
            strike: ed.isActive('strike'),
            code: ed.isActive('code'),
            highlight: ed.isActive('highlight'),
            color: ed.getAttributes('textStyle').color,
            disabled: !ed.isEditable || ed.isActive('codeBlock'),
          }
        : null,
  })
  if (!editor || !state) return null
  const options = [
    {
      label: 'Bold',
      icon: Bold,
      active: state.bold,
      run: () => editor.chain().focus().toggleBold().run(),
    },
    {
      label: 'Italic',
      icon: Italic,
      active: state.italic,
      run: () => editor.chain().focus().toggleItalic().run(),
    },
    {
      label: 'Strikethrough',
      icon: Strikethrough,
      active: state.strike,
      run: () => editor.chain().focus().toggleStrike().run(),
    },
    {
      label: 'Inline code',
      icon: Code,
      active: state.code,
      run: () => editor.chain().focus().toggleCode().run(),
    },
    {
      label: 'Highlight',
      icon: Highlighter,
      active: state.highlight,
      run: () => editor.chain().focus().toggleHighlight().run(),
    },
  ]
  return (
    <div
      role="toolbar"
      aria-label="Text formatting"
      className="flex items-center gap-0.5"
      onMouseDownCapture={(event) => {
        event.preventDefault()
        event.stopPropagation()
      }}
    >
      <DocTextStylePicker editor={editor} />
      <span aria-hidden="true" className="mx-1 h-4 w-px bg-border" />
      {options.map(({ label, icon: Icon, active, run }) => (
        <button
          key={label}
          type="button"
          title={label}
          aria-label={label}
          aria-pressed={active}
          disabled={state.disabled}
          onClick={run}
          className={`flex size-6 cursor-pointer items-center justify-center rounded transition-colors focus-visible:ring-2 focus-visible:ring-ink/30 disabled:cursor-not-allowed disabled:opacity-40 ${active ? 'bg-warm text-ink' : 'text-muted hover:bg-warm hover:text-ink'}`}
        >
          <Icon size={13} strokeWidth={1.75} aria-hidden="true" />
        </button>
      ))}
      {!state.disabled && <DocTextColorPicker editor={editor} />}
    </div>
  )
}
