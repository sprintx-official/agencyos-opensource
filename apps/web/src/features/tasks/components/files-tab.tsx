import { useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Eye } from 'lucide-react'
import { toast } from 'sonner'
import { FilePreviewModal } from '@/shared/components/file-preview/file-preview-modal'
import { type PreviewFile } from '@/shared/components/file-preview/file-preview-types'
import { useSignedFileUrls } from '@/features/projects/components/project-chat/use-signed-file-urls'
import { attachFileToTask, detachFileFromTask, fetchFilePreviewUrl, uploadTaskFiles } from '../api'
import { FilePickerModal } from './file-picker-modal'
import { fileTypeIcon } from '../tasks.utils'
import { formatFileSize } from '../types'
import type { TaskInfo } from '../types'

interface FilesTabProps {
  task: TaskInfo
  canEdit?: boolean
  showHeading?: boolean
}

export function FilesTab({ task, canEdit = true, showHeading = true }: FilesTabProps) {
  const queryClient = useQueryClient()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [previewIndex, setPreviewIndex] = useState<number | null>(null)
  const [fetchedUrls, setFetchedUrls] = useState<Record<string, string>>({})
  const attachments = task.attachments || []

  const signedUrls = useSignedFileUrls(attachments.map((file) => ({ fileId: file.id })))
  const urlFor = (fileId: string) => fetchedUrls[fileId] ?? signedUrls[fileId] ?? ''
  const previewFiles: PreviewFile[] = attachments.map((file) => ({
    fileId: file.id,
    fileName: file.fileName,
    fileSize: file.fileSize,
    mimeType: file.mimeType,
    url: urlFor(file.id),
  }))

  const handlePreview = async (fileId: string) => {
    const index = attachments.findIndex((file) => file.id === fileId)
    if (index < 0) return
    if (!urlFor(fileId)) {
      try {
        const previewUrl = await fetchFilePreviewUrl(fileId)
        setFetchedUrls((prev) => ({ ...prev, [fileId]: previewUrl }))
      } catch {
        toast.error('Could not open this file')
        return
      }
    }
    setPreviewIndex(index)
  }

  const uploadMutation = useMutation({
    mutationFn: async (files: File[]) => {
      const formData = new FormData()
      files.forEach((f) => formData.append('files', f))
      if (task.projectId) formData.append('projectId', task.projectId)
      if (task.accountId) formData.append('accountId', task.accountId)
      const uploaded = await uploadTaskFiles(formData)
      await Promise.all(uploaded.map((a) => attachFileToTask(task.id, a.id)))
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['task', task.id] })
      toast.success('File uploaded')
    },
    onError: () => toast.error('Upload failed'),
  })

  const detachMutation = useMutation({
    mutationFn: (attachmentId: string) => detachFileFromTask(task.id, attachmentId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['task', task.id] }),
    onError: () => toast.error('Failed to remove file'),
  })

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? [])
    if (files.length > 0) {
      uploadMutation.mutate(files, {
        onSettled: () => {
          if (fileInputRef.current) fileInputRef.current.value = ''
        },
      })
    }
  }

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    const files = Array.from(e.dataTransfer.files ?? [])
    if (files.length > 0) uploadMutation.mutate(files)
  }

  return (
    <div>
      <div className="mb-3 flex items-center justify-end">
        {showHeading && (
          <span className="mr-auto text-[11px] font-medium uppercase tracking-wider text-muted">
            Attached Files
          </span>
        )}
        {canEdit && (
          <div className="flex items-center gap-1">
            <button
              onClick={() => setPickerOpen(true)}
              className="text-xs text-tag-blue-text cursor-pointer px-2 py-0.5 rounded-md hover:bg-tag-blue transition-colors border-none bg-transparent"
            >
              Pick from project
            </button>
            <button
              data-manage="tasks"
              onClick={() => fileInputRef.current?.click()}
              className="text-xs text-tag-blue-text cursor-pointer px-2 py-0.5 rounded-md hover:bg-tag-blue transition-colors border-none bg-transparent"
            >
              Upload
            </button>
          </div>
        )}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        multiple
        className="hidden"
        onChange={handleFileSelect}
      />

      {attachments.length > 0 ? (
        <div className="space-y-0.5">
          {attachments.map((file) => (
            <div
              key={file.id}
              role="button"
              tabIndex={0}
              title="Preview file"
              onClick={() => void handlePreview(file.id)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault()
                  void handlePreview(file.id)
                }
              }}
              className="group flex items-center gap-2.5 px-2.5 py-[7px] rounded-lg hover:bg-warm transition-colors cursor-pointer"
            >
              <div className="w-[30px] h-[30px] rounded-md bg-surface border border-border flex items-center justify-center text-[13px]">
                {fileTypeIcon(file.fileType)}
              </div>
              <span className="text-[13px] font-medium flex-1 truncate">{file.fileName}</span>
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation()
                  void handlePreview(file.id)
                }}
                className="text-muted hover:text-ink cursor-pointer transition-colors border-none bg-transparent"
                title="Preview"
                aria-label="Preview file"
              >
                <Eye className="h-4 w-4" />
              </button>
              <span className="text-[11px] text-muted">{formatFileSize(file.fileSize)}</span>
              {canEdit && (
                <button
                  data-manage="tasks"
                  onClick={(event) => {
                    event.stopPropagation()
                    detachMutation.mutate(file.id)
                  }}
                  className="opacity-0 group-hover:opacity-100 text-muted hover:text-ink cursor-pointer text-[13px] transition-opacity border-none bg-transparent"
                >
                  ✕
                </button>
              )}
            </div>
          ))}
        </div>
      ) : null}

      {canEdit && (
        <div
          onClick={() => fileInputRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDragEnter={(e) => e.preventDefault()}
          onDrop={handleDrop}
          className="border-2 border-dashed border-border rounded-lg py-5 text-center text-muted text-[13px] mt-2.5 cursor-pointer hover:border-accent hover:bg-surface transition-all"
        >
          {uploadMutation.isPending ? 'Uploading...' : 'Drop files here or click to upload'}
        </div>
      )}

      {previewIndex !== null && (
        <FilePreviewModal
          files={previewFiles}
          initialIndex={previewIndex}
          onClose={() => setPreviewIndex(null)}
        />
      )}

      {pickerOpen && (
        <FilePickerModal
          projectId={task.projectId}
          accountId={task.accountId}
          taskId={task.id}
          onClose={() => setPickerOpen(false)}
        />
      )}
    </div>
  )
}
