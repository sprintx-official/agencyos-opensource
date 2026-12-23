import { FileIcon as SharedFileIcon } from '@/shared/components/file-icon'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { MediaAttachmentItem, MediaScope } from '@agencyos/types'
import { FilePreviewModal } from './file-preview-modal'
import {
  getFilePreviewKind,
  type PreviewFile,
} from '@/shared/components/file-preview/file-preview-types'
import { useMediaLibrary } from './use-media-library'
import { formatBytes, timeAgo } from './media-library-utils'

function isPreviewable(file: { fileName: string; mimeType: string }): boolean {
  return getFilePreviewKind(file) !== null
}

function FileIcon({ mimeType, fileName }: { mimeType: string; fileName: string }) {
  const isPdf = mimeType === 'application/pdf'
  const isAudio = mimeType.startsWith('audio/')
  const isArchive = mimeType.includes('zip') || mimeType.includes('compressed')
  const isSheet = mimeType.includes('spreadsheet') || mimeType.includes('excel')
  const isDoc = mimeType.includes('word') || mimeType.includes('document')

  const tone = isPdf
    ? 'bg-red-50 text-red-600'
    : isAudio
      ? 'bg-purple-50 text-purple-600'
      : isArchive
        ? 'bg-amber-50 text-amber-600'
        : isSheet
          ? 'bg-emerald-50 text-emerald-600'
          : isDoc
            ? 'bg-blue-50 text-blue-600'
            : 'bg-surface text-muted'

  return (
    <div className={`w-9 h-9 rounded-md flex items-center justify-center flex-shrink-0 ${tone}`}>
      <SharedFileIcon fileName={fileName} mimeType={mimeType} className="size-6" />
    </div>
  )
}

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

export function FilesList({ scope }: { scope: MediaScope }) {
  const query = useMediaLibrary(scope, 'files')
  const items = useMemo(() => flattenAttachments(query.data?.pages), [query.data])
  const [previewIndex, setPreviewIndex] = useState<number | null>(null)

  const previewableFiles: PreviewFile[] = useMemo(
    () =>
      items
        .filter((i) => isPreviewable(i.attachment) && i.attachment.previewUrl)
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
      <div className="space-y-1 p-2">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-12 rounded-md bg-warm/40 animate-pulse" />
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
            d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z"
          />
        </svg>
        <p className="text-sm">No files yet</p>
      </div>
    )
  }

  return (
    <div className="pb-4">
      <ul>
        {items.map((item) => {
          const previewable = isPreviewable(item.attachment) && Boolean(item.attachment.previewUrl)
          const flatIndex = previewable
            ? previewableFiles.findIndex((f) => f.fileId === item.attachment.fileId)
            : -1

          const handleClick = () => {
            if (previewable && flatIndex >= 0) {
              setPreviewIndex(flatIndex)
            } else if (item.attachment.previewUrl) {
              window.open(item.attachment.previewUrl, '_blank', 'noopener,noreferrer')
            }
          }

          return (
            <li key={`${item.messageId}-${item.attachment.fileId}`}>
              <button
                onClick={handleClick}
                className="w-full flex items-center gap-3 px-3 py-2 hover:bg-surface text-left transition-colors group"
              >
                <FileIcon fileName={item.attachment.fileName} mimeType={item.attachment.mimeType} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-ink truncate">{item.attachment.fileName}</p>
                  <p className="text-[11px] text-muted truncate">
                    {formatBytes(item.attachment.fileSize)} · {item.sender.name} ·{' '}
                    {timeAgo(item.sentAt)}
                  </p>
                </div>
                {item.attachment.previewUrl && (
                  <a
                    href={item.attachment.previewUrl}
                    download={item.attachment.fileName}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="opacity-0 group-hover:opacity-100 p-1.5 text-muted hover:text-ink hover:bg-warm rounded-md transition-all"
                    title="Download"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={1.5}
                        d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
                      />
                    </svg>
                  </a>
                )}
              </button>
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
