import { useState, useRef, useEffect, useCallback } from 'react'
import { toast } from 'sonner'
import { useChatSearch } from '../../api/chat'
import type { ChatMessage } from '@/shared/lib/chat-store'

interface ChatSearchProps {
  projectId?: string
  conversationId?: string
  isDm?: boolean
  onClose: () => void
  onScrollToMessage: (messageId: string) => void
}

export function ChatSearch({
  projectId,
  conversationId,
  isDm,
  onClose,
  onScrollToMessage,
}: ChatSearchProps) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<ChatMessage[]>([])
  const inputRef = useRef<HTMLInputElement>(null)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const searchUrl = projectId
    ? `/projects/${projectId}/chat/search`
    : conversationId
      ? isDm
        ? `/dms/${conversationId}/search`
        : `/channels/${conversationId}/search`
      : null

  const searchMutation = useChatSearch(searchUrl)
  const searching = searchMutation.isPending

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  const search = useCallback(
    async (q: string) => {
      if (!q.trim() || !searchUrl) {
        setResults([])
        return
      }
      try {
        setResults(await searchMutation.mutateAsync(q.trim()))
      } catch (err) {
        setResults([])
        const status = (err as { response?: { status?: number } })?.response?.status
        toast.error(
          status === 403
            ? 'Access denied to this conversation'
            : 'Search failed — please try again',
        )
      }
    },
    [searchUrl, searchMutation],
  )

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value
    setQuery(value)
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => search(value), 300)
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') onClose()
  }

  const highlightMatch = (text: string, q: string) => {
    if (!q.trim()) return text
    const regex = new RegExp(`(${q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi')
    const parts = text.split(regex)
    return parts.map((part, i) =>
      regex.test(part) ? (
        <mark key={i} className="bg-yellow-200 text-ink rounded px-0.5">
          {part}
        </mark>
      ) : (
        part
      ),
    )
  }

  const formatTime = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    })
  }

  return (
    <div className="border-b border-border">
      <div className="flex items-center gap-2 px-4 py-2">
        <svg
          className="w-4 h-4 text-muted flex-shrink-0"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.5}
            d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
          />
        </svg>
        <input
          ref={inputRef}
          value={query}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          placeholder="Search messages..."
          className="flex-1 text-sm bg-transparent border-none outline-none placeholder:text-muted"
        />
        {searching && (
          <div className="w-4 h-4 border-2 border-border border-t-ink rounded-full animate-spin" />
        )}
        <button onClick={onClose} className="text-muted hover:text-ink transition-colors">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M6 18L18 6M6 6l12 12"
            />
          </svg>
        </button>
      </div>

      {results.length > 0 && (
        <div className="max-h-64 overflow-y-auto border-t border-border">
          {results.map((msg) => (
            <div
              key={msg.id}
              onClick={() => {
                onScrollToMessage(msg.id)
                onClose()
              }}
              className="px-4 py-2.5 hover:bg-warm transition-colors cursor-pointer border-b border-border last:border-b-0"
            >
              <div className="flex items-baseline justify-between gap-2 mb-0.5">
                <span className="text-xs font-medium text-ink">
                  {msg.sender ? `${msg.sender.firstName} ${msg.sender.lastName}` : 'Unknown'}
                </span>
                <span className="text-[10px] text-muted flex-shrink-0">
                  {formatTime(msg.sentAt)}
                </span>
              </div>
              <p className="text-xs text-muted line-clamp-2">
                {highlightMatch(msg.content, query)}
              </p>
            </div>
          ))}
        </div>
      )}

      {query.trim() && !searching && results.length === 0 && (
        <div className="px-4 py-3 text-xs text-muted text-center border-t border-border">
          No messages found for "{query}"
        </div>
      )}
    </div>
  )
}
