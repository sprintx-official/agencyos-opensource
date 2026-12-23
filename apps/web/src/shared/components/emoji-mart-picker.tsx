import { useEffect, useRef, type RefObject } from 'react'
import Picker from '@emoji-mart/react'
import { useEmojiData } from '@/shared/lib/use-emoji-data'
import './emoji-mart-picker.css'

export const EMOJI_PICKER_WIDTH = 324
export const EMOJI_PICKER_HEIGHT = 360

const SEARCH_STYLE = `
.search input[type="search"] {
  background-color: #fff;
  box-shadow: inset 0 0 0 1px #e5e5e5;
  border-radius: 8px;
}
.search input[type="search"]:focus {
  background-color: #fff;
  box-shadow: inset 0 0 0 1px #202020;
}
`

function useShadowSearchStyle(container: RefObject<HTMLDivElement | null>, ready: boolean) {
  useEffect(() => {
    if (!ready) return
    let frame = 0
    let tries = 0
    const inject = () => {
      const root = container.current?.querySelector('em-emoji-picker')?.shadowRoot
      if (root) {
        if (root.querySelector('style[data-app-search]')) return
        const style = document.createElement('style')
        style.dataset.appSearch = ''
        style.textContent = SEARCH_STYLE
        root.appendChild(style)
        return
      }
      if (tries++ < 30) frame = requestAnimationFrame(inject)
    }
    inject()
    return () => cancelAnimationFrame(frame)
  }, [container, ready])
}

export function EmojiMartPicker({ onSelect }: { onSelect: (emoji: string) => void }) {
  const data = useEmojiData()
  const containerRef = useRef<HTMLDivElement>(null)
  useShadowSearchStyle(containerRef, !!data)
  if (!data) return <div style={{ width: EMOJI_PICKER_WIDTH, height: EMOJI_PICKER_HEIGHT }} />
  return (
    <div ref={containerRef}>
      <Picker
        data={data}
        onEmojiSelect={(e: { native: string }) => onSelect(e.native)}
        theme="light"
        previewPosition="none"
        skinTonePosition="search"
        navPosition="bottom"
        searchPosition="sticky"
        emojiButtonSize={30}
        emojiSize={20}
        perLine={10}
        maxFrequentRows={2}
      />
    </div>
  )
}
