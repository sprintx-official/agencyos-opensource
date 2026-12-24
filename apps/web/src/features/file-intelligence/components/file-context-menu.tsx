import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { retryExtraction, cancelExtraction, reextractFile } from '../api'
import type { ExtractionStatusUi } from '../types'

interface Props {
  attachmentId: string
  status: ExtractionStatusUi
  onOpen: () => void
  onClose: () => void
  position: { x: number; y: number }
}

export function FileContextMenu({ attachmentId, status, onOpen, onClose, position }: Props) {
  const qc = useQueryClient()

  const retry = useMutation({
    mutationFn: () => retryExtraction(attachmentId),
    onSuccess: () => {
      toast.success('Re-queued')
      qc.invalidateQueries({ queryKey: ['extraction-content', attachmentId] })
      qc.invalidateQueries({ queryKey: ['files'] })
      onClose()
    },
    onError: (err: unknown) => toast.error((err as Error).message),
  })
  const cancel = useMutation({
    mutationFn: () => cancelExtraction(attachmentId),
    onSuccess: () => {
      toast.success('Cancelled')
      qc.invalidateQueries({ queryKey: ['extraction-content', attachmentId] })
      qc.invalidateQueries({ queryKey: ['files'] })
      onClose()
    },
    onError: (err: unknown) => toast.error((err as Error).message),
  })
  const reextract = useMutation({
    mutationFn: () => reextractFile(attachmentId),
    onSuccess: () => {
      toast.success('Re-extraction queued')
      qc.invalidateQueries({ queryKey: ['extraction-content', attachmentId] })
      qc.invalidateQueries({ queryKey: ['files'] })
      onClose()
    },
    onError: (err: unknown) => toast.error((err as Error).message),
  })

  return (
    <ul
      role="menu"
      className="fixed z-50 bg-white border border-border rounded-md shadow-md py-1 text-sm min-w-[180px]"
      style={{ left: position.x, top: position.y }}
      onContextMenu={(e) => e.preventDefault()}
    >
      <li>
        <button onClick={onOpen} className="w-full text-left px-3 py-1.5 hover:bg-surface">
          Open
        </button>
      </li>
      <li>
        <hr className="my-1 border-border" />
      </li>
      {status === 'FAILED' && (
        <li>
          <button
            data-manage="files"
            disabled={retry.isPending}
            onClick={() => retry.mutate()}
            className="w-full text-left px-3 py-1.5 hover:bg-surface"
          >
            Retry extraction
          </button>
        </li>
      )}
      {status === 'EXTRACTED' && (
        <li>
          <button
            data-manage="files"
            disabled={reextract.isPending}
            onClick={() => reextract.mutate()}
            className="w-full text-left px-3 py-1.5 hover:bg-surface"
          >
            Re-extract
          </button>
        </li>
      )}
      {(status === 'PROCESSING' || status === 'PENDING') && (
        <li>
          <button
            data-manage="files"
            disabled={cancel.isPending}
            onClick={() => cancel.mutate()}
            className="w-full text-left px-3 py-1.5 hover:bg-surface text-tag-red-text"
          >
            Cancel extraction
          </button>
        </li>
      )}
    </ul>
  )
}
