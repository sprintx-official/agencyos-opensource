import { DeliveryFileIcon } from './delivery-file-icon'
import { DateInput } from '@/shared/components/date-time-picker/date-input'
import { useState, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { isBdEquivalent } from '@agencyos/types'
import { inputClass, labelClass } from '@/shared/lib/constants'
import { Modal } from '@/shared/components/modal'
import { relativeTimestamp } from '@/shared/lib/utils'
import { formatFileSize } from '@/shared/lib/format'
import {
  useDeliverableFiles,
  useFileDownloadUrl,
  useLogDelivery,
  useUploadDeliveryFiles,
} from '../api/files'

interface DeliveryLog {
  id: string
  deliverableId: string
  deliveredById: string
  notes: string | null
  deliveredAt: string
  deliveredBy: { id: string; firstName: string; lastName: string }
}

interface DeliveryLogSectionProps {
  projectId: string
  deliverableId: string
  deliveryLogs: DeliveryLog[]
  userRole?: string
}

function toLocalDatetimeInputValue(date: Date = new Date()): string {
  const offset = date.getTimezoneOffset() * 60000
  return new Date(date.getTime() - offset).toISOString().slice(0, 16)
}

export function DeliveryLogSection({
  projectId,
  deliverableId,
  deliveryLogs,
  userRole,
}: DeliveryLogSectionProps) {
  const queryClient = useQueryClient()
  const [showForm, setShowForm] = useState(false)
  const [notes, setNotes] = useState('')
  const [deliveredAt, setDeliveredAt] = useState(toLocalDatetimeInputValue())
  const [files, setFiles] = useState<File[]>([])
  const [uploading, setUploading] = useState(false)
  const [uploadedNote, setUploadedNote] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const { data: deliveryFiles } = useDeliverableFiles(deliverableId)
  const uploadFiles = useUploadDeliveryFiles()
  const downloadUrl = useFileDownloadUrl()

  const logMutation = useLogDelivery(projectId, deliverableId, {
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['deliverable', deliverableId] })
      queryClient.invalidateQueries({ queryKey: ['deliverable-files', deliverableId] })
      queryClient.invalidateQueries({ queryKey: ['projects', projectId] })
      toast.success('Delivery logged')
      setNotes('')
      setDeliveredAt(toLocalDatetimeInputValue())
      setFiles([])
      setUploadedNote(null)
      setUploading(false)
      setShowForm(false)
    },
    onError: () => {
      toast.error('Failed to log delivery')
      setUploading(false)
    },
  })

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setUploading(true)

    try {
      let attachNote = uploadedNote

      if (files.length > 0 && attachNote === null) {
        const formData = new FormData()
        files.forEach((f) => formData.append('files', f))
        formData.append('projectId', projectId)
        formData.append('deliverableId', deliverableId)
        await uploadFiles.mutateAsync(formData)
        const fileNames = files.map((f) => f.name).join(', ')
        attachNote = `Attached ${files.length} file${files.length > 1 ? 's' : ''}: ${fileNames}`
        setUploadedNote(attachNote)
      }

      const finalNotes = attachNote ? (notes ? `${notes}\n${attachNote}` : attachNote) : notes

      logMutation.mutate({ notes: finalNotes, deliveredAt })
    } catch {
      toast.error('Failed to upload files')
      setUploading(false)
    }
  }

  const removeFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index))
    setUploadedNote(null)
  }
  const isSubmitting = logMutation.isPending || uploading

  const closeForm = () => {
    setShowForm(false)
    setNotes('')
    setDeliveredAt(toLocalDatetimeInputValue())
    setFiles([])
    setUploadedNote(null)
  }

  return (
    <>
      <div className="bg-white border border-border rounded-xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <h3 className="text-xl" style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}>
            Delivery Log
          </h3>
          {(userRole === 'OWNER' || isBdEquivalent(userRole)) && (
            <button
              data-manage="projects"
              onClick={() => setShowForm(!showForm)}
              className="text-xs text-muted hover:text-ink transition-colors flex items-center gap-1"
            >
              <svg
                width="12"
                height="12"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              Log Delivery
            </button>
          )}
        </div>

        <Modal open={showForm} onClose={closeForm}>
          <div className="relative bg-white rounded-2xl border border-border shadow-2xl w-full max-w-md mx-4 sm:mx-0 max-h-[90vh] flex flex-col modal-panel">
            <div className="flex items-center justify-between px-6 pt-6 pb-4 border-b border-border">
              <h2
                className="text-2xl text-ink"
                style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
              >
                Log Delivery
              </h2>
              <button
                onClick={closeForm}
                className="text-muted hover:text-ink transition-colors p-1.5 hover:bg-warm rounded-lg"
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
              <div className="overflow-y-auto flex-1 px-6 py-5 space-y-3">
                <div>
                  <label className={labelClass}>Delivered At</label>
                  <DateInput
                    type="datetime-local"
                    value={deliveredAt}
                    onChange={(e) => setDeliveredAt(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Notes</label>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Delivery notes (optional)"
                    rows={3}
                    className={inputClass + ' resize-none'}
                  />
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  onChange={(e) => {
                    if (e.target.files) {
                      setFiles((prev) => [...prev, ...Array.from(e.target.files!)])
                      setUploadedNote(null)
                    }
                  }}
                  className="hidden"
                />

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="text-xs text-muted hover:text-ink flex items-center gap-1.5 px-2.5 py-1.5 border border-dashed border-border rounded-lg hover:border-ink/30 transition-colors"
                  >
                    <svg
                      width="12"
                      height="12"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" />
                    </svg>
                    Choose Files
                  </button>
                  {files.length > 0 && (
                    <span className="text-[10px] text-muted">
                      {files.length} file{files.length > 1 ? 's' : ''} selected
                    </span>
                  )}
                </div>

                {files.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {files.map((file, i) => (
                      <span
                        key={`${file.name}-${i}`}
                        className="inline-flex items-center gap-1 text-[10px] bg-warm border border-border rounded-md px-2 py-1"
                      >
                        {file.name}
                        <button
                          type="button"
                          onClick={() => removeFile(i)}
                          className="text-muted hover:text-red-500 transition-colors"
                        >
                          <svg
                            width="10"
                            height="10"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <line x1="18" y1="6" x2="6" y2="18" />
                            <line x1="6" y1="6" x2="18" y2="18" />
                          </svg>
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-border bg-surface/80 backdrop-blur-sm rounded-b-2xl">
                <button
                  type="button"
                  onClick={closeForm}
                  className="text-sm text-muted hover:text-ink px-4 py-2.5 rounded-lg hover:bg-warm transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="text-sm bg-ink text-surface font-medium px-5 py-2.5 rounded-lg hover:bg-accent transition-colors disabled:opacity-50"
                >
                  {isSubmitting ? 'Submitting...' : 'Submit'}
                </button>
              </div>
            </form>
          </div>
        </Modal>

        {deliveryLogs.length === 0 ? (
          <div className="px-5 py-8 text-center">
            <p className="text-muted text-sm">No deliveries logged yet</p>
          </div>
        ) : (
          <div className="px-5 py-3 space-y-0">
            {deliveryLogs.map((log, i) => {
              const revisionNum = deliveryLogs.length - i
              return (
                <div key={log.id} className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <div className="w-2 h-2 rounded-full bg-ink mt-2 shrink-0" />
                    {i < deliveryLogs.length - 1 && <div className="w-px flex-1 bg-border" />}
                  </div>
                  <div className="pb-4 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-medium px-1.5 py-0.5 bg-tag-blue text-tag-blue-text rounded-full">
                        Revision #{revisionNum}
                      </span>
                    </div>
                    {log.notes && <p className="text-sm mt-1 whitespace-pre-wrap">{log.notes}</p>}
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-[10px] text-muted">
                        {log.deliveredBy.firstName} {log.deliveredBy.lastName}
                      </span>
                      <span className="text-[10px] text-muted">
                        {relativeTimestamp(log.deliveredAt)}
                      </span>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {deliveryFiles && deliveryFiles.length > 0 && (
          <div className="px-5 py-3 border-t border-border">
            <p className="text-[10px] text-muted uppercase tracking-wider mb-2">Attached Files</p>
            <div className="space-y-1.5">
              {deliveryFiles.map((f) => (
                <button
                  key={f.id}
                  onClick={async () => {
                    try {
                      window.open(await downloadUrl.mutateAsync(f.id), '_blank')
                    } catch {
                      toast.error('Failed to download file')
                    }
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-lg border border-border hover:border-ink/30 hover:bg-warm transition-colors text-left"
                >
                  <DeliveryFileIcon fileName={f.fileName} mimeType={f.mimeType} />
                  <span className="text-sm truncate flex-1">{f.fileName}</span>
                  <span className="text-[10px] text-muted shrink-0">
                    {formatFileSize(f.fileSize)}
                  </span>
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="text-muted shrink-0"
                  >
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                    <polyline points="7 10 12 15 17 10" />
                    <line x1="12" y1="15" x2="12" y2="3" />
                  </svg>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </>
  )
}
