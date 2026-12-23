import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Modal } from '@/shared/components/modal'
import { FilePreviewContent } from '@/shared/components/file-preview/file-preview-content'
import type { PreviewFile } from '@/shared/components/file-preview/file-preview-types'
import { extractErrorMessage } from '@/shared/lib/api'
import { fetchCareersEmailAttachmentBlob, useImportCareersEmailCandidate } from '../../api'
import type { CareersEmailAttachmentDTO, CareersEmailCandidateDTO } from '../../types'

interface Props {
  message: CareersEmailCandidateDTO
  attachment: CareersEmailAttachmentDTO
  candidateName: string
  onClose: () => void
  onCreated: (candidateId: string) => void
}

interface LoadedPreview {
  blob: Blob
  url: string
}

export function CareersEmailReviewModal({
  message,
  attachment,
  candidateName,
  onClose,
  onCreated,
}: Props) {
  const importer = useImportCareersEmailCandidate()
  const [preview, setPreview] = useState<LoadedPreview | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [renderError, setRenderError] = useState(false)
  const [previewReady, setPreviewReady] = useState(false)
  const [downloaded, setDownloaded] = useState(false)
  const [reviewedDownload, setReviewedDownload] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    let objectUrl: string | null = null
    setPreview(null)
    setLoading(true)
    setLoadError(false)
    setRenderError(false)
    setPreviewReady(false)
    setDownloaded(false)
    setReviewedDownload(false)

    fetchCareersEmailAttachmentBlob({
      messageId: message.messageId,
      attachmentId: attachment.id,
    })
      .then((blob) => {
        objectUrl = URL.createObjectURL(blob)
        if (!active) {
          URL.revokeObjectURL(objectUrl)
          return
        }
        setPreview({ blob, url: objectUrl })
        setLoading(false)
      })
      .catch(() => {
        if (!active) return
        setLoading(false)
        setLoadError(true)
      })

    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [attachment.id, attempt, message.messageId])

  const previewFile: PreviewFile | null = preview
    ? {
        fileId: attachment.id,
        fileName: attachment.fileName,
        fileSize: attachment.size,
        mimeType: attachment.mimeType,
        url: preview.url,
        isLocal: true,
      }
    : null
  const canConfirm = previewReady || reviewedDownload

  async function downloadResume() {
    try {
      let blob = preview?.blob
      let url = preview?.url
      let temporary = false
      if (!blob || !url) {
        blob = await fetchCareersEmailAttachmentBlob({
          messageId: message.messageId,
          attachmentId: attachment.id,
        })
        url = URL.createObjectURL(blob)
        temporary = true
      }
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = attachment.fileName
      anchor.click()
      if (temporary) URL.revokeObjectURL(url)
      setDownloaded(true)
    } catch (error) {
      toast.error(extractErrorMessage(error, 'Could not download CV'))
    }
  }

  async function confirmImport() {
    if (!canConfirm || importer.isPending) return
    try {
      const candidate = await importer.mutateAsync({
        messageId: message.messageId,
        attachmentId: attachment.id,
        name: candidateName.trim(),
      })
      onCreated(candidate.id)
    } catch (error) {
      toast.error(extractErrorMessage(error, 'Could not create candidate'))
    }
  }

  return (
    <Modal open onClose={onClose} ariaLabel={`Review ${attachment.fileName}`} trapFocus>
      <div className="flex h-[92vh] w-[min(94vw,64rem)] flex-col overflow-hidden rounded-2xl border border-border bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-border px-5 py-4">
          <div className="min-w-0">
            <h2 className="truncate text-lg font-semibold text-ink">
              Review {attachment.fileName}
            </h2>
            <p className="mt-1 text-sm text-muted">
              {candidateName} · {message.senderEmail}
            </p>
            <p className="mt-0.5 truncate text-xs text-muted">
              {message.subject} · {new Date(message.receivedAt).toLocaleString()}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-2 text-muted hover:bg-warm hover:text-ink"
          >
            ×
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-hidden bg-surface p-4">
          {loading && <PreviewMessage>Loading CV…</PreviewMessage>}
          {loadError && (
            <PreviewMessage>
              <span>Could not load the CV preview.</span>
              <button
                type="button"
                onClick={() => setAttempt((value) => value + 1)}
                className="mt-3 rounded-lg border border-border bg-white px-3 py-1.5 font-medium text-ink"
              >
                Retry
              </button>
            </PreviewMessage>
          )}
          {previewFile && (
            <FilePreviewContent
              file={previewFile}
              layout="fullscreen"
              onDownload={downloadResume}
              onReady={() => {
                setPreviewReady(true)
                setRenderError(false)
              }}
              onError={() => {
                setPreviewReady(false)
                setRenderError(true)
              }}
            />
          )}
        </div>

        <div className="border-t border-border px-5 py-4">
          {(loadError || renderError) && (
            <div className="mb-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              <p>Preview unavailable. Download the CV and review it before confirming.</p>
              <button
                type="button"
                onClick={downloadResume}
                className="mt-2 font-medium text-amber-900 underline"
              >
                Download CV
              </button>
              {downloaded && (
                <label className="mt-2 flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={reviewedDownload}
                    onChange={(event) => setReviewedDownload(event.target.checked)}
                  />
                  I reviewed the downloaded file
                </label>
              )}
            </div>
          )}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-ink hover:bg-warm"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={confirmImport}
              disabled={!canConfirm || importer.isPending || !candidateName.trim()}
              className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {importer.isPending ? 'Creating…' : 'Confirm & Create Candidate'}
            </button>
          </div>
        </div>
      </div>
    </Modal>
  )
}

function PreviewMessage({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-full min-h-80 flex-col items-center justify-center text-sm text-muted">
      {children}
    </div>
  )
}
