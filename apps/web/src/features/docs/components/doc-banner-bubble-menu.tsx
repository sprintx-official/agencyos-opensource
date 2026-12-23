import type { Editor } from '@tiptap/react'
import { BubbleMenu } from '@tiptap/react/menus'
import { BANNER_COLORS, isBannerColor } from '../extensions/banner-colors'

interface DocBannerBubbleMenuProps {
  editor: Editor | null
}

export function DocBannerBubbleMenu({ editor }: DocBannerBubbleMenuProps) {
  if (!editor) return null

  const rawColor = editor.getAttributes('banner').color
  const activeColor = isBannerColor(rawColor) ? rawColor : undefined

  return (
    <BubbleMenu
      editor={editor}
      pluginKey="documentBannerFormatting"
      shouldShow={({ editor: ed }) =>
        ed.isEditable && ed.isActive('banner') && ed.state.selection.empty
      }
      options={{ placement: 'top' }}
      className="-translate-y-2 flex items-center gap-1 rounded-lg border border-border bg-surface p-1.5 shadow-sm"
    >
      <div className="flex items-center gap-1">
        {BANNER_COLORS.map((color) => {
          const isActive = activeColor === color.key
          return (
            <button
              key={color.key}
              type="button"
              aria-label={`Banner color: ${color.key}`}
              aria-pressed={isActive}
              title={color.key}
              onClick={() => editor.chain().focus().setBannerColor(color.key).run()}
              className={`h-4 w-4 rounded-full border transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-ink/40 ${
                isActive ? 'ring-2 ring-ink/20' : ''
              }`}
              style={{ background: color.bg, borderColor: color.border }}
            />
          )
        })}
      </div>

      <div className="mx-1 h-4 w-px bg-border" />

      <button
        type="button"
        onClick={() => editor.chain().focus().unsetBanner().run()}
        title="Remove banner"
        className="flex items-center gap-1 rounded px-1.5 py-0.5 text-xs text-muted transition-colors hover:bg-warm hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-ink/40"
      >
        <svg
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <line x1="18" y1="6" x2="6" y2="18" />
          <line x1="6" y1="6" x2="18" y2="18" />
        </svg>
        Remove
      </button>
    </BubbleMenu>
  )
}
