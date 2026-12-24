import { useEffect, useRef, useState } from 'react'
import { useModalPortal } from '@/shared/components/modal'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { retryExtraction } from '../api'
import type { ExtractionStatusUi } from '../types'

interface Props {
  status: ExtractionStatusUi
  errorCode?: string | null
  errorMessage?: string | null
  attachmentId?: string
  className?: string
}

const LABEL: Record<ExtractionStatusUi, string> = {
  NOT_QUEUED: 'Not extracted',
  PENDING: 'Pending',
  PROCESSING: 'Processing',
  EXTRACTED: 'Extracted',
  FAILED: 'Failed',
  CANCELLED: 'Cancelled',
  UNSUPPORTED: 'Unsupported',
}

const COLOR: Record<ExtractionStatusUi, string> = {
  NOT_QUEUED: 'bg-tag-grey-bg text-tag-grey-text',
  PENDING: 'bg-tag-yellow-bg text-tag-yellow-text',
  PROCESSING: 'bg-tag-blue-bg text-tag-blue-text',
  EXTRACTED: 'bg-tag-green-bg text-tag-green-text',
  FAILED: 'bg-tag-red-bg text-tag-red-text',
  CANCELLED: 'bg-tag-grey-bg text-tag-grey-text',
  UNSUPPORTED: 'bg-tag-grey-bg text-tag-grey-text',
}

export function ExtractionStatusPill({
  status,
  errorCode,
  errorMessage,
  attachmentId,
  className,
}: Props) {
  const createPortal = useModalPortal(() => {
    setPopoverOpen(false)
  })
  const [popoverOpen, setPopoverOpen] = useState(false)
  const pillRef = useRef<HTMLSpanElement>(null)
  const popoverRef = useRef<HTMLDivElement>(null)
  const qc = useQueryClient()

  const retry = useMutation({
    mutationFn: () => retryExtraction(attachmentId!),
    onSuccess: () => {
      toast.success('Re-queued for extraction')
      qc.invalidateQueries({ queryKey: ['extraction-content', attachmentId] })
      qc.invalidateQueries({ queryKey: ['files'] })
      setPopoverOpen(false)
    },
    onError: (err: unknown) => toast.error((err as Error).message),
  })

  // Close popover on outside click or Escape
  useEffect(() => {
    if (!popoverOpen) return
    const onMouseDown = (e: MouseEvent) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(e.target as Node) &&
        pillRef.current &&
        !pillRef.current.contains(e.target as Node)
      ) {
        setPopoverOpen(false)
      }
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPopoverOpen(false)
    }
    document.addEventListener('mousedown', onMouseDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onMouseDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [popoverOpen])

  const tooltip =
    status === 'FAILED' && errorCode ? `${LABEL[status]}: ${errorCode}` : LABEL[status]

  const isFailed = status === 'FAILED' && !!attachmentId

  const pillContent = (
    <span
      ref={pillRef}
      role={isFailed ? 'button' : undefined}
      tabIndex={isFailed ? 0 : undefined}
      onClick={isFailed ? () => setPopoverOpen((o) => !o) : undefined}
      onKeyDown={
        isFailed
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') setPopoverOpen((o) => !o)
            }
          : undefined
      }
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${COLOR[status]} ${isFailed ? 'cursor-pointer' : ''} ${className ?? ''}`}
      title={tooltip}
    >
      {status === 'PROCESSING' && (
        <span className="mr-1.5 w-1.5 h-1.5 rounded-full bg-current animate-pulse" />
      )}
      {LABEL[status]}
    </span>
  )

  if (!isFailed || !popoverOpen) return pillContent

  const rect = pillRef.current?.getBoundingClientRect()
  const popoverStyle: React.CSSProperties = rect
    ? {
        position: 'fixed',
        top: rect.bottom + 6,
        left: rect.left,
        zIndex: 9999,
      }
    : { position: 'fixed', top: 0, left: 0, zIndex: 9999 }

  const preview = errorMessage ? errorMessage.slice(0, 300) : null

  return (
    <>
      {pillContent}
      {createPortal(
        <div
          ref={popoverRef}
          style={popoverStyle}
          className="bg-white border border-border rounded-lg shadow-lg p-3 w-72 space-y-2"
        >
          {errorCode && <p className="text-xs font-medium text-tag-red-text">{errorCode}</p>}
          {preview && (
            <p className="text-xs text-muted whitespace-pre-wrap break-words">{preview}</p>
          )}
          {!errorCode && !preview && (
            <p className="text-xs text-muted">No error details available.</p>
          )}
          <button
            data-manage="files"
            onClick={() => retry.mutate()}
            disabled={retry.isPending}
            className="w-full px-3 py-1.5 text-xs bg-ink text-surface rounded-md hover:bg-ink/90 transition-colors disabled:opacity-50"
          >
            {retry.isPending ? 'Retrying…' : 'Retry'}
          </button>
        </div>,
        document.body,
      )}
    </>
  )
}
