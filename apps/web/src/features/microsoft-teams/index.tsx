import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import type { TeamsChat, TeamsDestination } from '@agencyos/types'
import { extractErrorMessage } from '@/shared/lib/api'
import { fetchTeamsChats, manageTeamsChat } from './api'
import { useAuthStore } from '@/shared/lib/auth'
import {
  ConversationContextMenu,
  type ContextMenuItem,
} from '@/features/conversations/components/conversation-context-menu'
import { useTeamsConnection } from './use-teams-connection'
import { TeamsChatPicker } from './teams-chat-picker'
import { teamsConversation } from './teams-presentation'
import { TeamsReader } from './teams-reader'

export function TeamsPanel({
  fillHeight = false,
  ...destination
}: TeamsDestination & { fillHeight?: boolean }) {
  const userId = useAuthStore((state) => state.user?.id)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [selected, setSelected] = useState<string | null>(null)
  const [menu, setMenu] = useState<{ x: number; y: number; items: ContextMenuItem[] } | null>(null)
  const [removeId, setRemoveId] = useState<string | null>(null)
  const owner = useAuthStore((state) => state.user?.role === 'OWNER')
  const client = useQueryClient()
  const connection = useTeamsConnection()
  const chats = useQuery<TeamsChat[]>({
    queryKey: ['microsoft-teams', 'chats', userId, destination],
    queryFn: () => fetchTeamsChats(destination),
    refetchInterval: 15000,
  })
  const action = useMutation({
    mutationFn: ({ id, action }: { id: string; action: 'sync' | 'stop' | 'remove' }) =>
      manageTeamsChat(id, action),
    onSuccess: (_, input) => {
      void client.invalidateQueries({ queryKey: ['microsoft-teams'] })
      void client.invalidateQueries({ queryKey: ['account-workspace', 'conversations'] })
      setRemoveId(null)
      toast.success(
        input.action === 'sync'
          ? 'Sync requested'
          : input.action === 'stop'
            ? 'Your sync source stopped'
            : 'Shared chat removed',
      )
    },
    onError: (error) => toast.error(extractErrorMessage(error, 'Could not update Teams chat')),
  })
  const rows = chats.data ?? []
  const active = rows.find((chat) => chat.id === selected) ?? rows[0]
  function openMenu(chat: TeamsChat, x: number, y: number) {
    const items: ContextMenuItem[] = [
      { label: 'Sync now', onClick: () => action.mutate({ id: chat.id, action: 'sync' }) },
    ]
    if (chat.connectedByMe)
      items.push({
        label: 'Stop my sync source',
        onClick: () => action.mutate({ id: chat.id, action: 'stop' }),
      })
    if (owner)
      items.push({
        label: 'Remove shared chat…',
        danger: true,
        onClick: () => setRemoveId(chat.id),
      })
    setMenu({
      x: Math.min(x, window.innerWidth - 200),
      y: Math.min(y, window.innerHeight - 140),
      items,
    })
  }
  const linkAction =
    connection.data?.connected && connection.data.configured ? (
      <button
        data-manage="conversations"
        onClick={() => setPickerOpen(!pickerOpen)}
        className="rounded-lg border border-border px-3 py-2 text-sm"
      >
        Link Teams chat
      </button>
    ) : (
      <a href="/settings#microsoft-teams" className="text-sm underline">
        Connect Microsoft Teams in Settings
      </a>
    )
  function chatActions(chat: TeamsChat) {
    return (
      <button
        aria-label={`Actions for ${chat.title}`}
        disabled={action.isPending}
        onClick={(event) => {
          const rect = event.currentTarget.getBoundingClientRect()
          openMenu(chat, rect.left, rect.bottom)
        }}
        onContextMenu={(event) => {
          event.preventDefault()
          openMenu(chat, event.clientX, event.clientY)
        }}
        className="p-3 text-muted"
      >
        ⋯
      </button>
    )
  }
  return (
    <section className={fillHeight ? 'flex flex-1 min-h-0 flex-col gap-4' : 'space-y-4'}>
      {!active && <div className="flex justify-end">{linkAction}</div>}
      {pickerOpen && (
        <TeamsChatPicker destination={destination} onClose={() => setPickerOpen(false)} />
      )}
      {removeId && (
        <div className="rounded-lg border border-red-200 p-3 text-sm">
          <p>
            Remove this shared chat and its imported messages from AgencyOS? This affects everyone.
            The original chat stays in Teams.
          </p>
          <div className="mt-2 flex gap-4">
            <button
              data-manage="conversations"
              disabled={action.isPending}
              onClick={() => action.mutate({ id: removeId, action: 'remove' })}
              className="text-red-600"
            >
              Remove shared chat
            </button>
            <button onClick={() => setRemoveId(null)}>Cancel</button>
          </div>
        </div>
      )}
      {chats.isPending ? (
        <p className="text-sm text-muted">Loading Teams chats…</p>
      ) : chats.isError ? (
        <p role="alert" className="text-sm text-red-600">
          Could not load Teams chats.{' '}
          <button onClick={() => void chats.refetch()} className="underline">
            Retry
          </button>
        </p>
      ) : !rows.length ? (
        <p className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted">
          No Teams chats linked yet. Connect your Microsoft account and select a client chat.
        </p>
      ) : (
        <div
          className={`grid overflow-hidden rounded-xl border border-border bg-surface ${rows.length > 1 ? 'md:grid-cols-[240px_1fr]' : ''} ${fillHeight ? `flex-1 min-h-0 ${rows.length > 1 ? 'grid-rows-[auto_minmax(0,1fr)] md:grid-rows-1' : 'grid-rows-1'}` : ''}`}
        >
          {rows.length > 1 && (
            <aside
              aria-label="Linked Teams chats"
              className={`border-b border-border md:border-b-0 md:border-r ${fillHeight ? 'min-h-0 max-h-40 overflow-y-auto md:max-h-none' : ''}`}
            >
              {rows.map((chat) => (
                <div
                  key={chat.id}
                  onContextMenu={(event) => {
                    event.preventDefault()
                    openMenu(chat, event.clientX, event.clientY)
                  }}
                  className={`flex items-center ${active?.id === chat.id ? 'bg-warm' : ''}`}
                >
                  <button
                    onClick={() => setSelected(chat.id)}
                    className="min-w-0 flex-1 p-3 text-left"
                  >
                    <span className="block truncate text-sm font-medium text-ink">
                      {chat.title}
                    </span>
                    <span className="text-xs text-muted">
                      {chat.projectId ? 'Project · ' : ''}
                      {chat.messageCount} messages
                    </span>
                  </button>
                  {chatActions(chat)}
                </div>
              ))}
            </aside>
          )}
          {active && (
            <div className={`min-w-0 flex flex-col ${fillHeight ? 'min-h-0' : 'h-[70vh]'}`}>
              <div className="shrink-0 border-b border-border p-3">
                <p className="mt-1 text-xs text-muted">
                  {active.lastSyncedAt
                    ? `Last synced ${new Date(active.lastSyncedAt).toLocaleString()}`
                    : 'Waiting for first sync'}
                  {active.sourceCount === 0
                    ? ' · sync paused: no connected participants'
                    : !active.historyComplete
                      ? ' · importing history'
                      : ''}
                </p>
                {active.error && (
                  <p role="alert" className="mt-1 text-xs text-red-600">
                    {active.error}
                  </p>
                )}
              </div>
              <TeamsReader
                key={active.id}
                conversation={teamsConversation(active)}
                headerActions={
                  <>
                    {linkAction}
                    {rows.length === 1 && chatActions(active)}
                  </>
                }
              />
            </div>
          )}
        </div>
      )}
      {menu && (
        <ConversationContextMenu position={menu} items={menu.items} onClose={() => setMenu(null)} />
      )}
    </section>
  )
}
