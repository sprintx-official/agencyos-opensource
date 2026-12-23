import { Modal } from '@/shared/components/modal'
import { ProjectSelect } from '@/shared/components/project-select'
import { useState, useCallback, useMemo } from 'react'
import { useDropzone } from 'react-dropzone'
import { toast } from 'sonner'
import { cn } from '@/shared/lib/utils'
import { labelClass } from '@/shared/lib/constants'
import { SelectMenu } from '@/shared/components/select-menu'
import { useUploadFiles } from '../hooks/use-files'
import { FileIcon } from './file-icon'
import { formatFileSize } from '../types'
import type { ClientOption, ProjectOption } from '../types'

interface UploadModalProps {
  open: boolean
  onClose: () => void
  clients: ClientOption[]
  projects: ProjectOption[]
  defaultClientId?: string
  defaultProjectId?: string
  isClient?: boolean
}

export function UploadModal({
  open,
  onClose,
  clients,
  projects,
  defaultClientId = '',
  defaultProjectId = '',
  isClient = false,
}: UploadModalProps) {
  const clientOptions = useMemo(
    () => [
      { value: '', label: 'No client' },
      ...clients.map((c) => ({ value: c.id, label: c.name })),
    ],
    [clients],
  )
  const [uploadFiles, setUploadFiles] = useState<File[]>([])
  const [uploadClientId, setUploadClientId] = useState(defaultClientId)
  const [uploadProjectId, setUploadProjectId] = useState(defaultProjectId)

  const onDrop = useCallback((accepted: File[]) => {
    setUploadFiles((prev) => [...prev, ...accepted])
  }, [])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({ onDrop })

  const handleClose = () => {
    setUploadFiles([])
    setUploadClientId('')
    setUploadProjectId('')
    onClose()
  }

  const upload = useUploadFiles((count) => {
    toast.success(`${count} file(s) uploaded`)
    handleClose()
  })
  const uploading = upload.isPending

  const handleUpload = () => {
    if (uploadFiles.length === 0) return
    const formData = new FormData()
    uploadFiles.forEach((f) => formData.append('files', f))
    if (uploadClientId) formData.append('accountId', uploadClientId)
    if (uploadProjectId) formData.append('projectId', uploadProjectId)
    upload.mutate(formData)
  }

  if (!open) return null

  return (
    <Modal
      open
      onClose={handleClose}
      unstyled
      ariaLabel="Upload files"
      closeOnEscape={!uploading}
      closeOnBackdropClick={!uploading}
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/30 backdrop-blur-sm"
    >
      <div className="relative bg-white rounded-2xl border border-border shadow-2xl w-full max-w-lg mx-4 sm:mx-0 max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-6 pt-6 pb-4 border-b border-border">
          <h2
            className="text-2xl text-ink"
            style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
          >
            Upload Files
          </h2>
          <button
            onClick={handleClose}
            aria-label="Close"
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

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          <div
            {...getRootProps()}
            className={cn(
              'border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors',
              isDragActive ? 'border-accent bg-accent/5' : 'border-border hover:border-ink/30',
            )}
          >
            <input {...getInputProps()} />
            <svg
              className="w-10 h-10 text-muted mx-auto mb-3"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              viewBox="0 0 24 24"
            >
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="17 8 12 3 7 8" />
              <line x1="12" y1="3" x2="12" y2="15" />
            </svg>
            <p className="text-sm text-ink font-medium">
              {isDragActive ? 'Drop files here...' : 'Drag & drop files here, or click to browse'}
            </p>
            <p className="text-xs text-muted mt-1">Any file type accepted</p>
          </div>

          {uploadFiles.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs text-muted font-medium uppercase tracking-wider">
                {uploadFiles.length} file(s) selected
              </p>
              {uploadFiles.map((f, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between bg-warm rounded-lg px-3 py-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <FileIcon
                      fileType="OTHER"
                      fileName={f.name}
                      mimeType={f.type}
                      className="w-5 h-5 flex-shrink-0"
                    />
                    <span className="text-sm text-ink truncate">{f.name}</span>
                    <span className="text-xs text-muted flex-shrink-0">
                      {formatFileSize(f.size)}
                    </span>
                  </div>
                  <button
                    onClick={() => setUploadFiles((prev) => prev.filter((_, j) => j !== i))}
                    className="text-muted hover:text-red-500 transition-colors p-1 flex-shrink-0"
                  >
                    <svg
                      width="14"
                      height="14"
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
              ))}
            </div>
          )}

          {!isClient && (
            <div>
              <label className={labelClass}>Client (optional)</label>
              <SelectMenu
                value={uploadClientId}
                options={clientOptions}
                onChange={setUploadClientId}
                ariaLabel="Client"
                searchable
              />
            </div>
          )}

          <div>
            <label className={labelClass}>Project{isClient ? ' *' : ' (optional)'}</label>
            <ProjectSelect
              projects={projects}
              value={uploadProjectId}
              onChange={setUploadProjectId}
              emptyLabel={isClient ? 'Select a project' : 'No project'}
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-border bg-surface/80 backdrop-blur-sm rounded-b-2xl">
          <button
            type="button"
            onClick={handleClose}
            className="px-4 py-2 text-sm text-muted hover:text-ink border border-border rounded-lg hover:bg-warm transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleUpload}
            disabled={uploading || uploadFiles.length === 0 || (isClient && !uploadProjectId)}
            className="px-4 py-2 text-sm bg-accent text-surface rounded-lg hover:bg-accent/90 transition-colors disabled:opacity-50"
          >
            {uploading
              ? 'Uploading...'
              : `Upload ${uploadFiles.length > 0 ? `(${uploadFiles.length})` : ''}`}
          </button>
        </div>
      </div>
    </Modal>
  )
}
