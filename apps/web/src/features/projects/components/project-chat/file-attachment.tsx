import { AttachmentCard } from '@/shared/components/attachment-card'
import { InlineVideoPlayer } from '@/shared/components/inline-video-player'
import { FileIcon } from '@/shared/components/file-icon'
import { useState } from 'react'
import { toast } from 'sonner'
import { getFilePreviewKind } from '@/shared/components/file-preview/file-preview-types'
import { useFileDownloadUrl, useFilePreviewUrl } from '../../api/files'
import { formatFileSize } from '@/shared/lib/format'
import { VoiceMessagePlayer } from './voice-message-player'

interface FileAttachmentProps {
  file: {
    fileId: string
    fileName: string
    fileSize: number
    mimeType: string
    previewUrl?: string
  }
  onClick?: (previewUrl: string) => void
}

function isPreviewableFile(fileName: string, mimeType: string) {
  return (
    mimeType.startsWith('image/') ||
    mimeType.startsWith('video/') ||
    mimeType === 'application/pdf' ||
    mimeType === 'text/markdown' ||
    mimeType === 'text/x-markdown' ||
    getFilePreviewKind({ fileName, mimeType }) === 'docx'
  )
}

export function FileAttachment({ file, onClick }: FileAttachmentProps) {
  const [retried, setRetried] = useState(false)
  const [override, setOverride] = useState<string | undefined>()
  const [failed, setFailed] = useState(false)
  const previewQuery = useFilePreviewUrl(
    file.fileId,
    !file.previewUrl && isPreviewableFile(file.fileName, file.mimeType),
  )
  const downloadUrl = useFileDownloadUrl()
  const url = override ?? file.previewUrl ?? previewQuery.data ?? undefined
  const unavailable = failed || previewQuery.isError

  const handleImgError = async () => {
    if (retried) return
    setRetried(true)
    const next = (await previewQuery.refetch()).data
    if (next) setOverride(next)
    else setFailed(true)
  }

  async function handleDownload() {
    try {
      window.location.href = await downloadUrl.mutateAsync(file.fileId)
    } catch {
      toast.error('Could not download file')
    }
  }

  if (file.mimeType.startsWith('video/')) {
    return (
      <InlineVideoPlayer
        key={file.fileId}
        src={url}
        title={file.fileName}
        unavailable={unavailable}
        onDownload={handleDownload}
        onPreview={url && onClick ? () => onClick(url) : undefined}
      />
    )
  }

  if (file.mimeType.startsWith('audio/')) {
    if (url) return <VoiceMessagePlayer src={url} fileName={file.fileName} />
    return (
      <div className="mt-1.5 w-[320px] max-w-full rounded-2xl bg-surface px-4 py-4 text-xs text-muted">
        Loading voice message…
      </div>
    )
  }

  if (file.mimeType.startsWith('image/') && url && !unavailable) {
    return (
      <div
        className="h-[200px] w-[280px] max-w-full overflow-hidden rounded-lg border border-border cursor-pointer"
        onClick={() => onClick?.(url)}
        data-copy-image-id={file.fileId}
      >
        <img
          src={url}
          alt={file.fileName}
          className="h-full w-full object-cover"
          onError={handleImgError}
        />
      </div>
    )
  }

  if (file.mimeType.startsWith('image/') && unavailable) {
    return (
      <div className="rounded-lg border border-border bg-surface px-3 py-2 w-[280px] max-w-full">
        <p className="text-xs text-muted">File unavailable</p>
        <p className="text-[10px] text-muted truncate">{file.fileName}</p>
      </div>
    )
  }

  if (file.mimeType.startsWith('image/')) {
    return (
      <div
        aria-label={`Loading ${file.fileName}`}
        className="h-[200px] w-[280px] max-w-full animate-pulse rounded-lg border border-border bg-surface"
      />
    )
  }

  const preview =
    url && onClick && isPreviewableFile(file.fileName, file.mimeType)
      ? () => onClick(url)
      : undefined
  const open = url ? () => window.open(url, '_blank', 'noopener,noreferrer') : undefined
  const loading =
    !url && !unavailable && isPreviewableFile(file.fileName, file.mimeType) && !!onClick
  return (
    <AttachmentCard
      title={file.fileName}
      onDownload={handleDownload}
      onPreview={preview}
      onOpen={open}
    >
      <button
        type="button"
        onClick={preview ?? open ?? handleDownload}
        disabled={loading}
        aria-label={`${preview ? 'Preview' : open ? 'Open' : 'Download'} ${file.fileName}`}
        className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 rounded-l-xl px-3 py-2.5 text-left focus-visible:outline-2 focus-visible:outline-teal-500 disabled:cursor-wait"
      >
        <FileAttachmentDetails file={file} />
        {loading && <span className="text-[10px] text-muted">Loading preview…</span>}
      </button>
    </AttachmentCard>
  )
}

function FileAttachmentDetails({ file }: Pick<FileAttachmentProps, 'file'>) {
  return (
    <>
      <div className="w-8 h-8 rounded-md bg-warm flex items-center justify-center flex-shrink-0">
        <FileIcon fileName={file.fileName} mimeType={file.mimeType} className="size-6" />
      </div>
      <div className="min-w-0">
        <p className="text-xs font-medium text-ink truncate">{file.fileName}</p>
        <p className="text-[10px] text-muted">{formatFileSize(file.fileSize)}</p>
      </div>
    </>
  )
}
