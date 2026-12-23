import { useEffect, useState } from 'react'
import { DocxViewer } from '@/shared/components/file-preview/docx-viewer'
import { PdfPreview } from '@/shared/components/file-preview/pdf-preview'
import { DOCX_MIME_TYPE } from '@/shared/components/file-preview/file-preview-types'
import { api } from '@/shared/lib/api'
import type { CandidateDTO } from '../../../types'

interface Props {
  candidate: CandidateDTO
}

function resumeKind(candidate: CandidateDTO): 'pdf' | 'docx' | 'doc' | 'other' {
  const name = (candidate.resumeFileName ?? candidate.resumeUrl ?? '').toLowerCase()
  if (name.endsWith('.pdf') || name.includes('.pdf')) return 'pdf'
  if (name.endsWith('.docx')) return 'docx'
  if (name.endsWith('.doc')) return 'doc'
  return 'other'
}

function Spinner({ label }: { label: string }) {
  return (
    <div className="absolute inset-0 z-10 flex items-center justify-center bg-surface/80">
      <div className="flex flex-col items-center gap-2">
        <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-accent" />
        <p className="text-sm text-muted">{label}</p>
      </div>
    </div>
  )
}

function DownloadCard({
  title,
  message,
  url,
  fileName,
}: {
  title: string
  message: string
  url: string
  fileName: string | null
}) {
  return (
    <div className="flex h-full min-h-96 flex-col items-center justify-center p-6 text-center">
      <div className="max-w-md rounded-xl border border-border bg-surface p-6">
        <p className="font-medium text-ink">{title}</p>
        <p className="mt-1 text-sm text-muted">{fileName ?? 'Resume file'}</p>
        <p className="mt-2 text-sm text-muted">{message}</p>
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent/90"
        >
          Download Resume
        </a>
      </div>
    </div>
  )
}

export function ResumeViewer({ candidate }: Props) {
  const url = candidate.resumeUrl as string
  const kind = resumeKind(candidate)

  const [pdfLoading, setPdfLoading] = useState(true)
  const [pdfError, setPdfError] = useState(false)
  const [pdfData, setPdfData] = useState<Blob | null>(null)

  useEffect(() => {
    if (kind !== 'pdf') return

    const controller = new AbortController()
    setPdfData(null)
    setPdfLoading(true)
    setPdfError(false)
    api
      .get<ArrayBuffer>(`/hiring/candidates/${candidate.id}/resume`, {
        responseType: 'arraybuffer',
        signal: controller.signal,
      })
      .then((response) => {
        if (!controller.signal.aborted)
          setPdfData(new Blob([response.data], { type: 'application/pdf' }))
      })
      .catch(() => {
        if (controller.signal.aborted) return
        setPdfLoading(false)
        setPdfError(true)
      })

    return () => controller.abort()
  }, [candidate.id, kind])

  if (kind === 'doc') {
    return (
      <DownloadCard
        title="Document resume (DOC)"
        message="DOC files cannot be previewed in the browser. Please download to view."
        url={url}
        fileName={candidate.resumeFileName}
      />
    )
  }

  if (kind === 'other') {
    return (
      <DownloadCard
        title="Resume file"
        message="This file type cannot be previewed. Please download to view."
        url={url}
        fileName={candidate.resumeFileName}
      />
    )
  }

  if (kind === 'docx') {
    return (
      <DocxViewer
        file={{
          fileId: candidate.id,
          fileName: candidate.resumeFileName ?? 'Resume.docx',
          mimeType: DOCX_MIME_TYPE,
          url,
        }}
        onDownload={() => window.open(url, '_blank', 'noopener,noreferrer')}
      />
    )
  }

  return (
    <div className="relative h-full min-h-0 bg-surface">
      {pdfLoading && !pdfError && <Spinner label="Loading resume…" />}
      {pdfError ? (
        <DownloadCard
          title="Error loading resume"
          message="Failed to load the resume. Please download it instead."
          url={url}
          fileName={candidate.resumeFileName}
        />
      ) : (
        pdfData && (
          <PdfPreview
            key={candidate.id}
            file={{
              fileId: candidate.id,
              fileName: candidate.resumeFileName ?? 'Resume.pdf',
              mimeType: 'application/pdf',
              url,
            }}
            data={pdfData}
            onReady={() => setPdfLoading(false)}
            onError={() => {
              setPdfLoading(false)
              setPdfError(true)
            }}
          />
        )
      )}
    </div>
  )
}
