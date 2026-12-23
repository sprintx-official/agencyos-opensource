import { useCallback } from 'react'
import { Sticker } from 'lucide-react'
import { toast } from 'sonner'
import { type AttachedFile, useAttachSticker } from '../../api/chat'
import { StickerPickerPopover, type StickerResult } from './sticker-picker'

interface Props {
  disabled?: boolean
  parentMessageId?: string
  onSend: (data: {
    content: string
    parentMessageId?: string
    fileAttachments?: AttachedFile[]
  }) => Promise<{ ok: boolean; error?: string }>
}

export function ComposerStickerButton({ disabled, parentMessageId, onSend }: Props) {
  const attach = useAttachSticker()
  const handleSelect = useCallback(
    async (sticker: StickerResult) => {
      try {
        const attached = await attach.mutateAsync({
          id: sticker.id,
          title: sticker.title,
          url: sticker.full.url,
          width: sticker.full.width,
          height: sticker.full.height,
        })
        await onSend({
          content: '',
          parentMessageId,
          fileAttachments: [attached],
        })
      } catch {
        toast.error('Failed to send sticker')
      }
    },
    [attach, onSend, parentMessageId],
  )

  return (
    <StickerPickerPopover
      onSelect={handleSelect}
      trigger={
        <button
          type="button"
          className="p-1.5 text-muted hover:text-ink transition-colors rounded-md hover:bg-surface"
          title="Send a sticker"
          disabled={disabled}
          aria-label="Sticker picker"
        >
          <Sticker className="w-4 h-4" />
        </button>
      }
    />
  )
}
