import { toast } from 'sonner'
import { useChatStore } from '@/shared/lib/chat-store'

function restoreMain(snapshot: ReturnType<typeof useChatStore.getState>['messages'][number]) {
  useChatStore.setState((s) => {
    if (s.messages.some((m) => m.id === snapshot.id)) return s
    const restored = [...s.messages, snapshot].sort(
      (a, b) => new Date(a.sentAt).getTime() - new Date(b.sentAt).getTime(),
    )
    return { messages: restored }
  })
}

function isLaterMessageTime(candidate: string, current?: string | null) {
  if (!current) return true
  const candidateTime = Date.parse(candidate)
  const currentTime = Date.parse(current)
  if (Number.isNaN(candidateTime) || Number.isNaN(currentTime)) return candidate > current
  return candidateTime > currentTime
}

export function restoreThread(
  parentId: string,
  snapshot: ReturnType<typeof useChatStore.getState>['messages'][number],
) {
  useChatStore.setState((s) => {
    const existing = s.threadMessages[parentId] || []
    if (existing.some((m) => m.id === snapshot.id)) return s
    const restored = [...existing, snapshot].sort(
      (a, b) => new Date(a.sentAt).getTime() - new Date(b.sentAt).getTime(),
    )
    return {
      threadMessages: { ...s.threadMessages, [parentId]: restored },
      messages: s.messages.map((message) =>
        message.id === parentId
          ? {
              ...message,
              threadReplyCount: (message.threadReplyCount || 0) + 1,
              lastThreadReplyAt: isLaterMessageTime(snapshot.sentAt, message.lastThreadReplyAt)
                ? snapshot.sentAt
                : message.lastThreadReplyAt,
              latestThreadReply: isLaterMessageTime(snapshot.sentAt, message.lastThreadReplyAt)
                ? { sentAt: snapshot.sentAt, sender: snapshot.sender }
                : message.latestThreadReply,
            }
          : message,
      ),
    }
  })
}

export function useChatDelete(
  deleteMessage: (id: string) => Promise<{ ok: boolean; error?: string }>,
) {
  return (messageId: string) => {
    const store = useChatStore.getState()

    const mainSnapshot = store.messages.find((m) => m.id === messageId)
    let threadParent: string | null = null
    let snapshot = mainSnapshot

    if (!mainSnapshot) {
      for (const [pid, replies] of Object.entries(store.threadMessages)) {
        const found = replies.find((m) => m.id === messageId)
        if (found) {
          threadParent = pid
          snapshot = found
          break
        }
      }
    }

    if (!snapshot) return

    // Capture for closure — snapshot is guaranteed non-null here
    const msg = snapshot
    const parent = threadParent

    store.deleteMessage(messageId, parent ?? undefined)

    let cancelled = false
    const undoTimer = setTimeout(() => {
      if (cancelled) return
      deleteMessage(messageId)
        .then((result) => {
          if (!result.ok) {
            if (parent) {
              restoreThread(parent, msg)
            } else {
              restoreMain(msg)
            }
            toast.error(result.error || 'Failed to delete message')
          }
        })
        .catch(() => {
          if (parent) restoreThread(parent, msg)
          else restoreMain(msg)
          toast.error('Failed to delete message')
        })
    }, 5000)

    toast.success('Message deleted', {
      duration: 5000,
      action: {
        label: 'Undo',
        onClick: () => {
          cancelled = true
          clearTimeout(undoTimer)
          if (parent) {
            restoreThread(parent, msg)
          } else {
            restoreMain(msg)
          }
        },
      },
    })
  }
}
