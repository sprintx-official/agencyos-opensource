import { useCallback } from 'react'
import { toast } from 'sonner'
import { type AttachedFile, useAttachGif } from '../../api/chat'
import { GifPickerPopover, type GifResult } from './gif-picker'

interface Props {
  disabled?: boolean
  parentMessageId?: string
  onSend: (data: {
    content: string
    parentMessageId?: string
    fileAttachments?: AttachedFile[]
  }) => Promise<{ ok: boolean; error?: string }>
}

export function ComposerGifButton({ disabled, parentMessageId, onSend }: Props) {
  const attach = useAttachGif()
  const handleSelect = useCallback(
    async (gif: GifResult) => {
      try {
        const attached = await attach.mutateAsync({
          id: gif.id,
          title: gif.title,
          url: gif.full.url,
          width: gif.full.width,
          height: gif.full.height,
        })
        await onSend({
          content: '',
          parentMessageId,
          fileAttachments: [attached],
        })
      } catch {
        toast.error('Failed to send GIF')
      }
    },
    [attach, onSend, parentMessageId],
  )

  return (
    <GifPickerPopover
      onSelect={handleSelect}
      trigger={
        <button
          type="button"
          className="p-1.5 text-muted hover:text-ink transition-colors rounded-md hover:bg-surface text-[10px] font-bold tracking-tight"
          title="Send a GIF"
          disabled={disabled}
          aria-label="GIF picker"
        >
          GIF
        </button>
      }
    />
  )
}
