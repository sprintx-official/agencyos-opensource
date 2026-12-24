import { useEffect, useId, useState } from 'react'
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { ExternalLink, RefreshCw, Search } from 'lucide-react'
import { toast } from 'sonner'
import type { TeamsAvailableChat, TeamsDestination } from '@agencyos/types'
import { extractErrorMessage } from '@/shared/lib/api'
import { fetchTeamsDiscoverPage, linkTeamsChat } from './api'
import { useAuthStore } from '@/shared/lib/auth'
import { getAvatarColor, getInitials } from '@/shared/lib/utils'

type ChatFilter = 'all' | 'group' | 'oneOnOne'
const filters: { value: ChatFilter; label: string }[] = [
  { value: 'all', label: 'All chats' },
  { value: 'oneOnOne', label: 'One-to-one' },
  { value: 'group', label: 'Groups' },
]

export function TeamsChatPicker({
  destination,
  onClose,
}: {
  destination: TeamsDestination
  onClose: () => void
}) {
  const userId = useAuthStore((state) => state.user?.id)
  const radioName = useId()
  const [chatId, setChatId] = useState('')
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<ChatFilter>('all')
  const client = useQueryClient()
  const chats = useInfiniteQuery({
    queryKey: ['microsoft-teams', 'discover', userId],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => fetchTeamsDiscoverPage(pageParam),
    getNextPageParam: (page) => page.cursor ?? undefined,
    staleTime: 60000,
    refetchOnWindowFocus: false,
    retry: false,
  })
  const { hasNextPage, isFetching, isError, fetchNextPage } = chats
  const pageCount = chats.data?.pages.length ?? 0
  useEffect(() => {
    if (hasNextPage && !isFetching && !isError) void fetchNextPage()
  }, [hasNextPage, isFetching, isError, fetchNextPage, pageCount])
  const link = useMutation({
    mutationFn: (selectedId: string) => linkTeamsChat(destination, selectedId),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['account-workspace', 'conversations'] })
      void client.invalidateQueries({ queryKey: ['microsoft-teams', 'chats'] })
      toast.success('Teams chat linked')
      onClose()
    },
    onError: (error) => toast.error(extractErrorMessage(error, 'Could not link Teams chat')),
  })
  const options = [
    ...new Map(
      chats.data?.pages.flatMap((page) => page.items).map((chat) => [chat.id, chat]) ?? [],
    ).values(),
  ]
  const query = search.trim().toLowerCase()
  const visible = options.filter(
    (chat) =>
      (filter === 'all' || chat.chatType === filter) && chat.title.toLowerCase().includes(query),
  )
  const titleCounts = new Map<string, number>()
  for (const chat of options) {
    const key = `${chat.chatType}:${chat.title}`
    titleCounts.set(key, (titleCounts.get(key) ?? 0) + 1)
  }
  const isDuplicate = (chat: TeamsAvailableChat) =>
    (titleCounts.get(`${chat.chatType}:${chat.title}`) ?? 0) > 1
  const selected = options.find((chat) => chat.id === chatId)
  const loading = chats.isPending || (!chats.isError && (chats.hasNextPage || chats.isFetching))
  return (
    <div className="flex min-h-0 max-h-[min(65vh,32rem)] flex-col gap-3 rounded-xl border border-border bg-white p-4 shadow-sm">
      <div className="flex shrink-0 items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-ink">Link a Teams chat</h3>
          <p className="mt-1 text-xs text-muted">
            Selected chat history will be shared with staff who can access this{' '}
            {destination.projectId ? 'project and its account' : 'account'}.
          </p>
        </div>
        <button
          type="button"
          aria-label="Refresh Teams chats"
          disabled={chats.isFetching || link.isPending}
          onClick={() => void chats.refetch()}
          className="rounded-md p-2 text-muted hover:bg-warm disabled:opacity-40"
        >
          <RefreshCw size={15} className={chats.isFetching ? 'animate-spin' : ''} />
        </button>
      </div>
      <label className="flex shrink-0 items-center gap-2 rounded-lg border border-border px-3 py-2 focus-within:border-ink/40">
        <Search size={15} className="shrink-0 text-muted" />
        <input
          type="search"
          aria-label="Search Teams chats"
          placeholder="Search chats by name…"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className="min-w-0 flex-1 bg-transparent text-sm outline-none"
        />
      </label>
      <div role="group" aria-label="Filter chats" className="flex shrink-0 flex-wrap gap-1">
        {filters.map((item) => (
          <button
            key={item.value}
            type="button"
            aria-pressed={filter === item.value}
            onClick={() => setFilter(item.value)}
            className={`rounded-md px-3 py-1.5 text-xs transition-colors ${filter === item.value ? 'bg-ink text-white' : 'text-muted hover:bg-warm'}`}
          >
            {item.label}
          </button>
        ))}
      </div>
      <p role="status" className="shrink-0 text-xs text-muted">
        {options.length} chat{options.length === 1 ? '' : 's'} loaded
        {query || filter !== 'all' ? ` · ${visible.length} matching` : ''}
        {loading ? ' · Loading more…' : chats.isError ? ' · Incomplete' : ''}
      </p>
      {chats.isError && (
        <p role="alert" className="shrink-0 text-xs text-red-600">
          Could not load all Teams chats.{' '}
          <button
            type="button"
            disabled={chats.isFetching}
            className="underline"
            onClick={() =>
              void (chats.isFetchNextPageError ? chats.fetchNextPage() : chats.refetch())
            }
          >
            Retry
          </button>
        </p>
      )}
      <fieldset
        aria-label="Teams chats"
        className="min-h-0 max-h-56 flex-1 overflow-y-auto rounded-lg border border-border"
      >
        <legend className="sr-only">Choose a Teams chat</legend>
        {visible.map((chat) => (
          <div
            key={chat.id}
            className={`flex items-center border-b border-border/60 last:border-b-0 hover:bg-warm ${chatId === chat.id ? 'bg-warm' : ''}`}
          >
            <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 px-3 py-2.5">
              <input
                type="radio"
                name={radioName}
                value={chat.id}
                checked={chatId === chat.id}
                disabled={link.isPending}
                onChange={() => setChatId(chat.id)}
                className="shrink-0 accent-ink"
              />
              <span
                aria-hidden="true"
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[11px] font-semibold ${getAvatarColor(chat.title)}`}
              >
                {getInitials(chat.title)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-ink" title={chat.title}>
                  {chat.title}
                </span>
                <span className="block text-[11px] text-muted">
                  {chat.chatType === 'oneOnOne' ? 'One-to-one' : 'Group'}
                </span>
                {isDuplicate(chat) && (
                  <span className="block truncate text-[10px] text-muted" title={chat.id}>
                    {chat.id}
                  </span>
                )}
              </span>
            </label>
            {chat.webUrl && (
              <a
                href={chat.webUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Open ${chat.title}${isDuplicate(chat) ? ` (${chat.id})` : ''} in Teams`}
                title="Open this chat in Teams"
                className="mr-2 shrink-0 rounded-md p-2 text-muted hover:bg-white hover:text-ink"
              >
                <ExternalLink size={14} />
              </a>
            )}
          </div>
        ))}
        {!visible.length && (
          <p className="px-3 py-6 text-center text-sm text-muted">
            {loading
              ? 'Still loading chats…'
              : chats.isError
                ? 'Search applies to the chats loaded so far.'
                : options.length
                  ? 'No matching chats found.'
                  : 'No Teams chats found for your Microsoft account.'}
          </p>
        )}
      </fieldset>
      <div className="flex shrink-0 flex-wrap items-center gap-3 border-t border-border pt-3">
        {selected && (
          <p
            className="w-full min-w-0 truncate text-xs text-muted"
            title={`${selected.title}${isDuplicate(selected) ? ` — ${selected.id}` : ''}`}
          >
            Selected: {selected.title}
            {isDuplicate(selected) ? ` — ${selected.id}` : ''}
          </p>
        )}
        <button
          data-manage="conversations"
          type="button"
          disabled={!chatId || link.isPending}
          onClick={() => link.mutate(chatId)}
          className="rounded-lg bg-ink px-3 py-2 text-sm text-white disabled:opacity-50"
        >
          {link.isPending ? 'Linking…' : 'Link selected chat'}
        </button>
        <button
          type="button"
          disabled={link.isPending}
          onClick={onClose}
          className="text-sm text-muted"
        >
          Cancel
        </button>
      </div>
    </div>
  )
}
