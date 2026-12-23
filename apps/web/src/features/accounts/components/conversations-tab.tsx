import { useState } from 'react'
import { isBdEquivalent } from '@agencyos/types'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { useAccountConversations } from '@/features/accounts/api'
import { useAuthStore } from '@/shared/lib/auth'
import { platformStyle } from '@/shared/lib/constants'
import { getAvatarColor, getInitials } from '@/shared/lib/utils'
import type { ConversationInfo } from '@/features/conversations/types'
import { relativeTimestamp } from '@/features/conversations/types'
import { deleteImportedConversation } from '@/features/conversations/api'
import { ConfirmModal } from '@/shared/components/checklist/confirm-modal'
import { ConversationContextMenu } from '@/features/conversations/components/conversation-context-menu'

export function ConversationsTab({ accountId }: { accountId: string }) {
  const queryClient = useQueryClient()
  const role = useAuthStore((s) => s.user?.role)
  const canDelete = role === 'OWNER' || isBdEquivalent(role)
  const [menu, setMenu] = useState<{
    conv: ConversationInfo
    position: { x: number; y: number }
  } | null>(null)
  const [pendingDelete, setPendingDelete] = useState<ConversationInfo | null>(null)

  const { data: conversations = [], isLoading, isError } = useAccountConversations(accountId)

  const deleteMutation = useMutation({
    mutationFn: deleteImportedConversation,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['conversations'] })
      toast.success('Conversation deleted')
    },
    onError: () => toast.error('Failed to delete conversation'),
  })

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="w-6 h-6 border-2 border-border border-t-ink rounded-full animate-spin" />
      </div>
    )
  }

  if (isError) {
    return (
      <div className="bg-white border border-border rounded-xl p-12 text-center">
        <p className="text-muted text-sm">Failed to load conversations</p>
      </div>
    )
  }

  if (conversations.length === 0) {
    return (
      <div className="bg-white border border-border rounded-xl p-12 text-center">
        <p className="text-muted text-sm">No conversations yet</p>
      </div>
    )
  }

  return (
    <div className="bg-white border border-border rounded-xl divide-y divide-border">
      {conversations.map((conv) => {
        const name = conv.title || conv.account?.name || 'Unknown'
        const initials = getInitials(name)
        const color = getAvatarColor(name)
        const ps = platformStyle[conv.platform as keyof typeof platformStyle] ?? {
          bg: 'bg-gray-50',
          text: 'text-gray-600',
          label: conv.platform,
        }

        return (
          <Link
            key={conv.id}
            to={`/accounts/workspace/${accountId}?tab=conv:${conv.id}`}
            onContextMenu={(e) => {
              if (!canDelete || conv.type !== 'IMPORTED') return
              e.preventDefault()
              setMenu({ conv, position: { x: e.clientX, y: e.clientY } })
            }}
            className="flex items-start gap-3 px-5 py-4 hover:bg-warm transition-colors no-underline text-ink"
          >
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center text-xs font-semibold shrink-0 ${color}`}
            >
              {initials}
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-medium truncate">{name}</p>
                {conv.lastMessage && (
                  <span className="text-[11px] text-muted shrink-0">
                    {relativeTimestamp(conv.lastMessage.sentAt)}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${ps.bg} ${ps.text}`}
                >
                  {ps.label}
                </span>
                {conv.project && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-warm text-muted border border-border/60 truncate max-w-[120px]">
                    {conv.project.name}
                  </span>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 mt-1">
                <p className="text-xs text-muted truncate flex-1">
                  {conv.lastMessage
                    ? conv.lastMessage.content.replace(/\n/g, ' ')
                    : 'No messages yet'}
                </p>
                <span className="text-[10px] bg-ink/10 text-ink/70 px-1.5 py-0.5 rounded-full shrink-0 font-medium">
                  {conv.messageCount}
                </span>
              </div>
            </div>
          </Link>
        )
      })}

      {menu && (
        <ConversationContextMenu
          position={menu.position}
          items={[
            {
              label: 'Delete conversation',
              danger: true,
              onClick: () => setPendingDelete(menu.conv),
            },
          ]}
          onClose={() => setMenu(null)}
        />
      )}

      <ConfirmModal
        open={!!pendingDelete}
        onClose={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) deleteMutation.mutate(pendingDelete.id)
          setPendingDelete(null)
        }}
        title="Delete conversation"
        message={`Delete this conversation with ${pendingDelete?.account?.name ?? 'this contact'}? You can restore it from Trash.`}
        confirmLabel="Delete"
        danger
      />
    </div>
  )
}
