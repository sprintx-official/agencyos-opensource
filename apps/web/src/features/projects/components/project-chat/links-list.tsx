import { useEffect, useMemo, useRef } from 'react'
import type { LinkItem, MediaScope } from '@agencyos/types'
import { useMediaLibrary } from './use-media-library'
import { safeHostname, timeAgo } from './media-library-utils'

function flattenLinks(pages: { data: { type: string }[] }[] | undefined): LinkItem[] {
  if (!pages) return []
  const out: LinkItem[] = []
  for (const page of pages) {
    for (const item of page.data) {
      if (item.type === 'link') out.push(item as LinkItem)
    }
  }
  return out
}

export function LinksList({ scope }: { scope: MediaScope }) {
  const query = useMediaLibrary(scope, 'links')
  const items = useMemo(() => flattenLinks(query.data?.pages), [query.data])

  const sentinelRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const node = sentinelRef.current
    if (!node) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && query.hasNextPage && !query.isFetchingNextPage) {
          query.fetchNextPage()
        }
      },
      { rootMargin: '200px' },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [query])

  if (query.isLoading) {
    return (
      <div className="space-y-1 p-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-16 rounded-md bg-warm/40 animate-pulse" />
        ))}
      </div>
    )
  }

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 px-4 text-center text-muted">
        <svg
          className="w-10 h-10 mb-3 opacity-50"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.5}
            d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1"
          />
        </svg>
        <p className="text-sm">No links yet</p>
      </div>
    )
  }

  return (
    <div className="pb-4">
      <ul>
        {items.map((item, idx) => {
          const hostname = safeHostname(item.url)
          const favicon = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(hostname)}&sz=32`
          return (
            <li key={`${item.messageId}-${idx}-${item.url}`}>
              <a
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-start gap-3 px-3 py-2.5 hover:bg-surface transition-colors"
              >
                <img
                  src={favicon}
                  alt=""
                  className="w-8 h-8 rounded mt-0.5 flex-shrink-0 bg-surface"
                  loading="lazy"
                  onError={(e) => {
                    e.currentTarget.style.visibility = 'hidden'
                  }}
                />
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-ink truncate">{hostname}</p>
                  <p className="text-[11px] text-blue-600 hover:underline truncate">{item.url}</p>
                  <p className="text-[11px] text-muted line-clamp-2 mt-0.5">
                    {item.contentSnippet}
                  </p>
                  <p className="text-[10px] text-muted mt-1">
                    {item.sender.name} · {timeAgo(item.sentAt)}
                  </p>
                </div>
              </a>
            </li>
          )
        })}
      </ul>
      <div ref={sentinelRef} className="h-8" />
      {query.isFetchingNextPage && (
        <div className="flex justify-center py-3">
          <div className="w-4 h-4 border-2 border-border border-t-ink rounded-full animate-spin" />
        </div>
      )}
    </div>
  )
}
