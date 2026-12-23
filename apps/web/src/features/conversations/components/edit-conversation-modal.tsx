import { useState, useEffect } from 'react'
import { toast } from 'sonner'
import { SelectMenu } from '@/shared/components/select-menu'
import { useUpdateImportedConversation } from '../use-message-thread-data'
import { Modal } from '@/shared/components/modal'
import type { ConversationInfo } from '../types'

const platformOptions = [
  'WHATSAPP',
  'SLACK',
  'EMAIL',
  'UPWORK',
  'FIVERR',
  'TEAMS',
  'TELEGRAM',
  'LINKEDIN',
  'WEBSITE',
  'DIRECT',
  'OTHER',
].map((p) => ({ value: p, label: p.charAt(0) + p.slice(1).toLowerCase().replace('_', ' ') }))

interface EditConversationModalProps {
  open: boolean
  onClose: () => void
  conv: ConversationInfo
}

export function EditConversationModal({ open, onClose, conv }: EditConversationModalProps) {
  const update = useUpdateImportedConversation(conv.id)
  const [title, setTitle] = useState(conv.title || '')
  const [platform, setPlatform] = useState(conv.platform || 'OTHER')

  useEffect(() => {
    if (open) {
      setTitle(conv.title || '')
      setPlatform(conv.platform || 'OTHER')
    }
  }, [open, conv])

  async function handleSave() {
    const convPayload: Record<string, unknown> = {}
    if (title !== (conv.title || '')) convPayload.title = title || null
    if (platform !== (conv.platform || 'OTHER')) convPayload.platform = platform

    try {
      if (Object.keys(convPayload).length > 0) await update.mutateAsync(convPayload)
      toast.success('Conversation updated')
      onClose()
    } catch {
      toast.error('Failed to update conversation')
    }
  }

  return (
    <Modal open={open} onClose={onClose}>
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md mx-4 modal-panel">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <h2 className="text-sm font-semibold text-ink">Edit Conversation</h2>
          <button onClick={onClose} className="text-muted hover:text-ink transition-colors">
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >
              <path d="M18 6L6 18M6 6l12 12" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <div className="px-5 py-4 space-y-4">
          <div>
            <label className="text-xs font-medium text-ink mb-1.5 block">Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Conversation title..."
              className="w-full text-xs border border-border rounded-lg px-3 py-2 bg-white focus:outline-none focus:border-ink/40"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-ink mb-1.5 block">Platform</label>
            <SelectMenu
              value={platform}
              onChange={setPlatform}
              options={platformOptions}
              ariaLabel="Platform"
              className="w-full"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-border">
          <button
            onClick={onClose}
            className="text-xs text-muted hover:text-ink px-3 py-1.5 rounded-lg hover:bg-warm transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={update.isPending}
            className="text-xs font-medium bg-ink text-surface px-4 py-1.5 rounded-lg hover:bg-accent transition-colors disabled:opacity-50"
          >
            {update.isPending ? 'Saving...' : 'Save'}
          </button>
        </div>
      </div>
    </Modal>
  )
}
