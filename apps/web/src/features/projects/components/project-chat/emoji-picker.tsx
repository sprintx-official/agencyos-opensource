import { useRef, useState, type ReactNode, type RefObject } from 'react'
import { Popover } from '@/shared/components/popover'
import { EmojiMartPicker } from '@/shared/components/emoji-mart-picker'

const EMOJI_MAP: Record<string, string> = {
  thumbsup: '\u{1F44D}',
  thumbsdown: '\u{1F44E}',
  heart: '\u{2764}\u{FE0F}',
  laugh: '\u{1F602}',
  surprised: '\u{1F62E}',
  sad: '\u{1F622}',
  eyes: '\u{1F440}',
  fire: '\u{1F525}',
  check: '\u{2705}',
  rocket: '\u{1F680}',
  clap: '\u{1F44F}',
  thinking: '\u{1F914}',
  hundred: '\u{1F4AF}',
  pray: '\u{1F64F}',
  party: '\u{1F389}',
  plus_one: '\u{261D}\u{FE0F}',
}

type Side = 'top' | 'bottom'
type Align = 'start' | 'end'

interface EmojiPickerProps {
  anchorRef: RefObject<HTMLElement | null>
  onSelect: (emoji: string) => void
  onClose: () => void
  side?: Side
  align?: Align
}

export function EmojiPicker({
  anchorRef,
  onSelect,
  onClose,
  side = 'top',
  align = 'end',
}: EmojiPickerProps) {
  return (
    <Popover anchorRef={anchorRef} open onClose={onClose} side={side} align={align} offset={8}>
      <EmojiMartPicker onSelect={onSelect} />
    </Popover>
  )
}

interface EmojiPickerPopoverProps {
  trigger: ReactNode
  onSelect: (emoji: string) => void
  side?: Side
  align?: Align
}

export function EmojiPickerPopover({
  trigger,
  onSelect,
  side = 'top',
  align = 'start',
}: EmojiPickerPopoverProps) {
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLDivElement>(null)

  return (
    <>
      <div ref={triggerRef} onClick={() => setOpen((o) => !o)} className="inline-flex">
        {trigger}
      </div>
      <Popover
        anchorRef={triggerRef}
        open={open}
        onClose={() => setOpen(false)}
        side={side}
        align={align}
        offset={8}
      >
        <EmojiMartPicker
          onSelect={(emoji) => {
            onSelect(emoji)
            setOpen(false)
          }}
        />
      </Popover>
    </>
  )
}

export { EMOJI_MAP }
