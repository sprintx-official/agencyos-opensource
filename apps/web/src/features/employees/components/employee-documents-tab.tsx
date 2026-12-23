import { useEffect, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Download, FileText, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { extractErrorMessage } from '@/shared/lib/api'
import { formatDateOnly } from '@/shared/lib/date-only'
import {
  readEmployeeDocument,
  useEmployeeDocuments,
  useUploadEmployeeDocument,
  type EmployeeDocument,
  type EmployeeDocumentKind,
} from '../api/employee-documents'

const IMAGE_TYPES = '.jpg,.jpeg,.png,.webp'
const MAX_BYTES = 10 * 1024 * 1024
const CNIC_SLOTS = [
  { kind: 'CNIC_FRONT', label: 'CNIC front' },
  { kind: 'CNIC_BACK', label: 'CNIC back' },
] as const

export function EmployeeDocumentsTab({ employeeId }: { employeeId: string }) {
  const documents = useEmployeeDocuments(employeeId)
  const upload = useUploadEmployeeDocument(employeeId)

  function attach(kind: EmployeeDocumentKind, file?: File) {
    if (!file) return
    if (file.size > MAX_BYTES) {
      toast.error('Employee documents must be 10 MB or smaller')
      return
    }
    upload.mutate(
      { kind, file },
      {
        onSuccess: () => toast.success('Document uploaded'),
        onError: (error) => toast.error(extractErrorMessage(error, 'Could not upload document')),
      },
    )
  }

  if (documents.isError)
    return (
      <p role="alert" className="rounded-xl border border-border bg-panel p-5 text-sm text-muted">
        Could not load employee documents.{' '}
        <button type="button" className="underline" onClick={() => void documents.refetch()}>
          Try again
        </button>
      </p>
    )
  if (documents.isPending)
    return (
      <p role="status" className="text-sm text-muted">
        Loading documents…
      </p>
    )
  const attachments = documents.data.filter((doc) => doc.kind === 'ATTACHMENT')

  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-border bg-panel p-4 sm:p-5">
        <h2 className="font-semibold text-ink">CNIC images</h2>
        <p className="mt-1 text-xs text-muted">
          Visible to HR and Owners. JPEG, PNG, or WebP, up to 10 MB per image.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {CNIC_SLOTS.map(({ kind, label }) => {
            const doc = documents.data.find((entry) => entry.kind === kind)
            return (
              <div
                key={kind}
                className="min-w-0 space-y-3 rounded-lg border border-border bg-surface p-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-ink">{label}</h3>
                  <UploadControl
                    label={doc ? `Replace ${label}` : `Upload ${label}`}
                    accept={IMAGE_TYPES}
                    disabled={upload.isPending}
                    onFile={(file) => attach(kind, file)}
                  />
                </div>
                {doc ? (
                  <DocumentFile key={doc.uploadedAt} employeeId={employeeId} document={doc} />
                ) : (
                  <p className="text-xs text-muted">No image uploaded.</p>
                )}
              </div>
            )
          })}
        </div>
      </section>
      <section className="rounded-xl border border-border bg-panel p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="font-semibold text-ink">Additional documents</h2>
            <p className="mt-1 text-xs text-muted">
              PDF, Word (.docx), or image files, up to 10 MB each.
            </p>
          </div>
          <UploadControl
            label="Attach document"
            accept={`.pdf,.docx,${IMAGE_TYPES}`}
            disabled={upload.isPending}
            onFile={(file) => attach('ATTACHMENT', file)}
          />
        </div>
        {attachments.length ? (
          <ul className="mt-3 divide-y divide-border">
            {attachments.map((doc) => (
              <li key={doc.id} className="py-3">
                <DocumentFile employeeId={employeeId} document={doc} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 text-sm text-muted">No documents attached.</p>
        )}
        {upload.isPending && (
          <p role="status" className="mt-3 text-xs text-muted">
            Uploading document…
          </p>
        )}
      </section>
    </div>
  )
}

function UploadControl({
  label,
  accept,
  disabled,
  onFile,
}: {
  label: string
  accept: string
  disabled: boolean
  onFile: (file?: File) => void
}) {
  return (
    <label
      className={`inline-flex items-center gap-1.5 rounded-lg border border-border bg-panel px-2.5 py-1.5 text-xs font-medium text-ink focus-within:outline-2 focus-within:outline-accent ${disabled ? 'opacity-50' : 'cursor-pointer hover:bg-warm'}`}
    >
      <Upload className="size-3.5" aria-hidden="true" />
      {label}
      <input
        type="file"
        className="sr-only"
        aria-label={label}
        accept={accept}
        disabled={disabled}
        onChange={(event) => {
          const file = event.currentTarget.files?.[0]
          event.currentTarget.value = ''
          onFile(file)
        }}
      />
    </label>
  )
}

function DocumentFile({
  employeeId,
  document: doc,
}: {
  employeeId: string
  document: EmployeeDocument
}) {
  const [preview, setPreview] = useState<string | null>(null)
  const access = useMutation({
    mutationFn: () => readEmployeeDocument(employeeId, doc.id),
    gcTime: 0,
  })
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview)
    },
    [preview],
  )

  function open(action: 'preview' | 'download') {
    access.mutate(undefined, {
      onSuccess: (blob) => {
        const url = URL.createObjectURL(blob)
        if (action === 'preview') {
          setPreview(url)
          return
        }
        const link = window.document.createElement('a')
        link.href = url
        link.download = doc.name
        link.click()
        window.setTimeout(() => URL.revokeObjectURL(url), 1000)
      },
      onError: (error) => toast.error(extractErrorMessage(error, 'Could not open document')),
    })
  }

  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-start gap-2">
          <FileText aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted" />
          <div className="min-w-0">
            <p className="wrap-break-word text-sm font-medium text-ink">{doc.name}</p>
            <p className="text-xs text-muted">
              {formatDateOnly(
                doc.uploadedAt,
                { day: 'numeric', month: 'short', year: 'numeric' },
                'en-GB',
              )}
            </p>
          </div>
        </div>
        <div className="flex gap-3 text-xs font-medium text-ink">
          {doc.mimeType.startsWith('image/') && (
            <button
              type="button"
              disabled={access.isPending}
              onClick={() => (preview ? setPreview(null) : open('preview'))}
              className="underline underline-offset-2 disabled:opacity-50"
            >
              {preview ? 'Hide image' : 'View image'}
            </button>
          )}
          <button
            type="button"
            disabled={access.isPending}
            onClick={() => open('download')}
            className="inline-flex items-center gap-1 underline underline-offset-2 disabled:opacity-50"
          >
            <Download aria-hidden="true" className="size-3.5" /> Download
          </button>
        </div>
      </div>
      {preview && (
        <img
          className="mt-3 max-h-80 w-full rounded-lg object-contain"
          src={preview}
          alt={doc.name}
        />
      )}
    </div>
  )
}
