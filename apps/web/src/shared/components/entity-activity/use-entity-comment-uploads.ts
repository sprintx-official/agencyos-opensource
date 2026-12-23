import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { attachEntityFile, uploadEntityFile } from './entity-activity-api'
import {
  createPendingUpload,
  revokePendingPreview,
  updatePendingUploadProgress,
  type PendingComposerFile,
} from '@/features/projects/components/project-chat/composer-pending-files'

interface UploadContext {
  basePath: string
  projectId?: string | null
  accountId?: string | null
}

export function useEntityCommentUploads({ basePath, projectId, accountId }: UploadContext) {
  const [pendingFiles, setPendingFiles] = useState<PendingComposerFile[]>([])
  const [uploading, setUploading] = useState(false)
  const filesRef = useRef(pendingFiles)
  const nextIdRef = useRef(0)

  useEffect(() => {
    filesRef.current = pendingFiles
  }, [pendingFiles])
  useEffect(() => () => filesRef.current.forEach((file) => revokePendingPreview(file)), [])

  const uploadFiles = useCallback(
    async (files: File[]) => {
      const prefix = Date.now()
      const uploads = files.map((file) => ({
        file,
        pending: createPendingUpload(file, `entity-upload-${prefix}-${nextIdRef.current++}`),
      }))
      setPendingFiles((current) => [...current, ...uploads.map(({ pending }) => pending)])
      setUploading(true)
      for (const { file, pending } of uploads) {
        try {
          const formData = new FormData()
          formData.append('files', file)
          if (projectId) formData.append('projectId', projectId)
          else if (accountId) formData.append('accountId', accountId)
          const response = await uploadEntityFile(formData, (progress) =>
            setPendingFiles((current) =>
              updatePendingUploadProgress(current, pending.fileId, progress),
            ),
          )
          const uploaded = response[0]
          if (!uploaded) throw new Error('Upload returned no file')
          await attachEntityFile(basePath, uploaded.id)
          setPendingFiles((current) =>
            current.map((candidate) =>
              candidate.fileId === pending.fileId
                ? {
                    ...candidate,
                    fileId: uploaded.id,
                    fileName: uploaded.fileName,
                    fileSize: uploaded.fileSize,
                    mimeType: uploaded.mimeType,
                    uploading: false,
                    progress: 100,
                  }
                : candidate,
            ),
          )
        } catch {
          setPendingFiles((current) =>
            current.filter((candidate) => candidate.fileId !== pending.fileId),
          )
          revokePendingPreview(pending)
          toast.error('Failed to upload file')
        }
      }
      setUploading(false)
    },
    [accountId, basePath, projectId],
  )

  const removePendingFile = useCallback((fileId: string) => {
    const file = filesRef.current.find((candidate) => candidate.fileId === fileId)
    if (file) revokePendingPreview(file)
    setPendingFiles((current) => current.filter((candidate) => candidate.fileId !== fileId))
  }, [])
  const clearPendingFiles = useCallback(() => {
    filesRef.current.forEach((file) => revokePendingPreview(file))
    setPendingFiles([])
  }, [])
  return { pendingFiles, uploading, uploadFiles, removePendingFile, clearPendingFiles }
}
