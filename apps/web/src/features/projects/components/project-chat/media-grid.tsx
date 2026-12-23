import { useEffect, useMemo, useRef, useState } from 'react'
import type { MediaAttachmentItem, MediaScope } from '@agencyos/types'
import { FilePreviewModal } from './file-preview-modal'
import type { PreviewFile } from '@/shared/components/file-preview/file-preview-types'
import { useMediaLibrary } from './use-media-library'
import { monthLabel } from './media-library-utils'

function flattenAttachments(
  pages: { data: { type: string }[] }[] | undefined,
): MediaAttachmentItem[] {
  if (!pages) return []
  const out: MediaAttachmentItem[] = []
  for (const page of pages) {
    for (const item of page.data) {
      if (item.type === 'attachment') out.push(item as MediaAttachmentItem)
    }
  }
  return out
}

function groupByMonth(
  items: MediaAttachmentItem[],
): { month: string; items: MediaAttachmentItem[] }[] {
  const groups = new Map<string, MediaAttachmentItem[]>()
  for (const item of items) {
    const month = monthLabel(item.sentAt)
    const list = groups.get(month) ?? []
    list.push(item)
    groups.set(month, list)
  }
  return Array.from(groups.entries()).map(([month, items]) => ({ month, items }))
}

export function MediaGrid({
  scope,
  columnsClassName = 'grid-cols-3',
}: {
  scope: MediaScope
  columnsClassName?: string
}) {
  const query = useMediaLibrary(scope, 'media')
  const items = useMemo(() => flattenAttachments(query.data?.pages), [query.data])
  const groups = useMemo(() => groupByMonth(items), [items])
  const [previewIndex, setPreviewIndex] = useState<number | null>(null)

  const previewableFiles: PreviewFile[] = useMemo(
    () =>
      items
        .filter((i) => i.attachment.previewUrl)
        .map((i) => ({
          fileId: i.attachment.fileId,
          fileName: i.attachment.fileName,
          fileSize: i.attachment.fileSize,
          mimeType: i.attachment.mimeType,
          url: i.attachment.previewUrl as string,
        })),
    [items],
  )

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
      <div className={`grid ${columnsClassName} gap-1 p-1`}>
        {Array.from({ length: 9 }).map((_, i) => (
          <div key={i} className="aspect-square bg-warm/40 animate-pulse" />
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
            d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
          />
        </svg>
        <p className="text-sm">No media yet</p>
      </div>
    )
  }

  return (
    <div className="pb-4">
      {groups.map((group) => (
        <div key={group.month}>
          <div className="sticky top-0 z-10 bg-white/95 backdrop-blur px-4 py-2 text-[11px] font-semibold uppercase tracking-wide text-muted border-b border-border">
            {group.month}
          </div>
          <div className={`grid ${columnsClassName} gap-1 p-1`}>
            {group.items.map((item) => {
              const isVideo = item.attachment.mimeType.startsWith('video/')
              const url = item.attachment.previewUrl
              const flatIndex = previewableFiles.findIndex(
                (f) => f.fileId === item.attachment.fileId,
              )
              return (
                <button
                  key={`${item.messageId}-${item.attachment.fileId}`}
                  onClick={() => flatIndex >= 0 && setPreviewIndex(flatIndex)}
                  className="relative aspect-square bg-surface group overflow-hidden focus:outline-none focus:ring-2 focus:ring-ink/40"
                  title={item.attachment.fileName}
                >
                  {url ? (
                    <img
                      src={url}
                      alt={item.attachment.fileName}
                      loading="lazy"
                      className="w-full h-full object-cover transition-transform group-hover:scale-105"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-muted text-[10px] px-2 text-center">
                      {item.attachment.fileName}
                    </div>
                  )}
                  {isVideo && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/20">
                      <svg
                        className="w-8 h-8 text-white drop-shadow"
                        fill="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path d="M8 5v14l11-7z" />
                      </svg>
                    </div>
                  )}
                </button>
              )
            })}
          </div>
        </div>
      ))}
      <div ref={sentinelRef} className="h-8" />
      {query.isFetchingNextPage && (
        <div className="flex justify-center py-3">
          <div className="w-4 h-4 border-2 border-border border-t-ink rounded-full animate-spin" />
        </div>
      )}

      {previewIndex !== null && (
        <FilePreviewModal
          files={previewableFiles}
          initialIndex={previewIndex}
          onClose={() => setPreviewIndex(null)}
        />
      )}
    </div>
  )
}
