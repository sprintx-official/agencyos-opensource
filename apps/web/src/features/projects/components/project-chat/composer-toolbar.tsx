import { isPreviewableComposerFile, type PendingComposerFile } from './composer-pending-files'

interface RecordingBarProps {
  duration: number
  onCancel: () => void
  onStop: () => void
}

function formatDuration(secs: number) {
  const m = Math.floor(secs / 60)
  const s = secs % 60
  return `${m}:${s.toString().padStart(2, '0')}`
}

export function RecordingBar({ duration, onCancel, onStop }: RecordingBarProps) {
  return (
    <div className="px-4 pb-4 pt-2">
      <div className="border border-red-200 rounded-lg bg-red-50/50 px-4 py-3 flex items-center gap-3">
        <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" />
        <span className="text-sm text-ink font-medium tabular-nums">
          {formatDuration(duration)}
        </span>
        <span className="text-xs text-muted">Recording...</span>
        <div className="ml-auto flex items-center gap-2">
          <button
            onClick={onCancel}
            className="p-1.5 text-muted hover:text-red-600 transition-colors rounded-md hover:bg-red-100"
            title="Cancel"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
          <button
            data-manage="conversations"
            onClick={onStop}
            className="p-1.5 bg-ink text-white rounded-md hover:bg-ink/90 transition-colors"
            title="Send recording"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24">
              <path
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5"
              />
            </svg>
          </button>
        </div>
      </div>
    </div>
  )
}

interface PendingFilesProps {
  files: PendingComposerFile[]
  onRemove: (fileId: string) => void
  onPreview?: (fileId: string) => void
}

export function PendingFiles({ files, onRemove, onPreview }: PendingFilesProps) {
  if (!files.length) return null

  return (
    <div className="flex flex-wrap gap-2 px-3 pt-3">
      {files.map((file) => {
        const canPreview = Boolean(onPreview && file.previewUrl && isPreviewableComposerFile(file))
        return file.mimeType.startsWith('image/') && file.previewUrl ? (
          <div
            key={file.fileId}
            className="relative h-24 w-28 overflow-hidden rounded-lg border border-border bg-surface"
          >
            <img src={file.previewUrl} alt={file.fileName} className="h-full w-full object-cover" />
            {onPreview && (
              <button
                type="button"
                onClick={() => onPreview(file.fileId)}
                aria-label={`Preview ${file.fileName}`}
                className="absolute inset-0 z-10 cursor-pointer"
              />
            )}
            <div className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/75 to-transparent px-2 pb-1 pt-4 text-[10px] text-white">
              {file.fileName}
            </div>
            {file.uploading && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/35 text-xs font-medium text-white">
                {file.progress ?? 0}%
              </div>
            )}
            <button
              type="button"
              onClick={() => onRemove(file.fileId)}
              aria-label={`Remove ${file.fileName}`}
              className="absolute right-1 top-1 z-20 flex h-5 w-5 items-center justify-center rounded-full bg-black/60 text-white transition-colors hover:bg-black/80"
            >
              <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </div>
        ) : (
          <div
            key={file.fileId}
            className="relative flex items-center gap-2 rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs"
          >
            <svg
              className="h-3.5 w-3.5 text-muted"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13"
              />
            </svg>
            <span className="max-w-[140px] truncate text-ink">{file.fileName}</span>
            {file.uploading && <span className="text-muted">{file.progress ?? 0}%</span>}
            {canPreview && (
              <button
                type="button"
                onClick={() => onPreview?.(file.fileId)}
                aria-label={`Preview ${file.fileName}`}
                className="absolute inset-0 z-10 cursor-pointer"
              />
            )}
            <button
              type="button"
              onClick={() => onRemove(file.fileId)}
              aria-label={`Remove ${file.fileName}`}
              className="relative z-20 ml-0.5 text-muted transition-colors hover:text-red-500"
            >
              <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </div>
        )
      })}
    </div>
  )
}
