import { Modal } from '@/shared/components/modal'
import { useEffect, useState } from 'react'
import { useAuthStore } from '@/shared/lib/auth'
import { useForwardMessageStore } from '../forward-message-store'
import { useForwardTargets, type ForwardTarget } from '../hooks/use-forward-targets'
import { useForwardMessage } from '../hooks/use-forward-message'
import { RecipientPicker } from './recipient-picker'
import { ForwardedMessagePreview } from './forwarded-message-preview'

export function ForwardMessageModal() {
  const { isOpen, sourceMessage, sourceMembers, close } = useForwardMessageStore()
  const userId = useAuthStore((s) => s.user?.id)
  const [selected, setSelected] = useState<ForwardTarget[]>([])
  const [searchInput, setSearchInput] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const { forward, isSending } = useForwardMessage()

  useEffect(() => {
    const t = setTimeout(() => setSearchQuery(searchInput.trim()), 300)
    return () => clearTimeout(t)
  }, [searchInput])

  const {
    data: targets = [],
    isLoading,
    error,
    refetch,
  } = useForwardTargets({
    enabled: isOpen,
    currentUserId: userId,
    excludeConversationId: sourceMessage?.conversationId,
    search: searchQuery,
  })

  useEffect(() => {
    if (!isOpen) {
      setSelected([])
      setSearchInput('')
      setSearchQuery('')
      return
    }
  }, [isOpen])

  if (!isOpen || !sourceMessage) return null

  const canSubmit = selected.length > 0 && !isSending

  async function handleSubmit() {
    if (!sourceMessage || selected.length === 0) return
    const res = await forward(
      sourceMessage.id,
      selected.map((s) => s.id),
    )
    if (res.ok) close()
  }

  return (
    <Modal
      open
      onClose={close}
      unstyled
      ariaLabel="Forward message"
      closeOnEscape={!isSending}
      closeOnBackdropClick={!isSending}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4 py-6"
    >
      <div
        className="bg-white rounded-xl shadow-xl w-full max-w-lg flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-border shrink-0">
          <div>
            <h2
              className="text-xl text-ink"
              style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
            >
              Forward this message
            </h2>
            <p className="text-[12px] text-muted mt-0.5">You can forward to any chat or channel.</p>
          </div>
          <button
            onClick={() => !isSending && close()}
            aria-label="Close"
            className="text-muted hover:text-ink transition-colors"
          >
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

        <div className="px-6 py-5 overflow-y-auto space-y-4">
          <RecipientPicker
            targets={targets}
            isLoading={isLoading}
            error={error}
            onRetry={() => refetch()}
            selected={selected}
            onChange={setSelected}
            search={searchInput}
            onSearchChange={setSearchInput}
          />

          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider text-muted mb-1.5">
              Message preview
            </p>
            <ForwardedMessagePreview message={sourceMessage} members={sourceMembers} />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 px-6 py-3.5 border-t border-border shrink-0">
          <button
            type="button"
            onClick={close}
            disabled={isSending}
            className="px-4 py-1.5 text-[13px] text-ink hover:bg-surface rounded-md transition-colors disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={!canSubmit}
            className="px-4 py-1.5 text-[13px] font-medium bg-ink text-surface rounded-md hover:bg-accent transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSending ? 'Forwarding…' : 'Forward'}
          </button>
        </div>
      </div>
    </Modal>
  )
}
