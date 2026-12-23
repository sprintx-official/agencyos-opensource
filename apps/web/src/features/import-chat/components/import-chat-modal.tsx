import { Modal } from '@/shared/components/modal'

import { useNavigate } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { ImportChat } from '../index'
import { useImportChatStore } from '../import-chat-store'

export function ImportChatModal() {
  const { isOpen, conversationId, mode, close } = useImportChatStore()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  async function handleDone(
    importedConversationId: string | null,
    importedAccountId: string | null,
  ) {
    if (importedConversationId) {
      await queryClient.refetchQueries({
        queryKey: ['messages', importedConversationId],
        exact: true,
      })
      queryClient.invalidateQueries({ queryKey: ['conversations'] })
      queryClient.invalidateQueries({ queryKey: ['account-workspace', 'conversations'] })
    }
    close()
    // Imported chats are listed under Accounts, so open the conversation there.
    if (importedConversationId && importedAccountId) {
      navigate(`/accounts/workspace/${importedAccountId}?tab=conv:${importedConversationId}`)
    }
  }

  if (!isOpen) return null

  const titleText = mode === 'append' ? 'Import more messages' : 'Import Chat'

  return (
    <Modal
      open
      onClose={close}
      unstyled
      ariaLabel="Import chat"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4 py-6"
    >
      <div
        className="bg-white rounded-xl shadow-xl w-full max-w-4xl flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-border shrink-0">
          <h2
            className="text-xl text-ink"
            style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
          >
            {titleText}
          </h2>
          <button
            onClick={close}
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
        <div className="px-6 py-5 overflow-y-auto">
          <ImportChat conversationId={conversationId} mode={mode} onDone={handleDone} />
        </div>
      </div>
    </Modal>
  )
}
