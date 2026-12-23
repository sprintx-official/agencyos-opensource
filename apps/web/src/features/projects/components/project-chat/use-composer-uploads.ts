import { useCallback, useRef } from 'react'
import { toast } from 'sonner'
import { isAxiosError } from 'axios'
import { api, extractErrorMessage } from '@/shared/lib/api'
import { formatFileSize } from '@/shared/lib/format'
import { useComposerAttachmentsStore } from '../../lib/composer-attachments-store'
import {
  createPendingUpload,
  revokePendingPreview,
  type PendingComposerFile,
} from './composer-pending-files'

const MAX_UPLOAD_BYTES = 100 * 1024 * 1024
const NO_FILES: PendingComposerFile[] = []

function uploadErrorMessage(err: unknown, fileName: string): string {
  if (isAxiosError(err) && err.response?.status === 413) {
    return `"${fileName}" is too large. The maximum file size is 100 MB.`
  }
  return extractErrorMessage(err, `Failed to upload "${fileName}". Please try again.`)
}

export function useComposerUploads(uploadUrl: string | null, scopeKey: string) {
  const pendingFiles = useComposerAttachmentsStore((s) => s.byScope[scopeKey]) ?? NO_FILES
  const uploading = pendingFiles.some((file) => file.uploading)
  const nextUploadIdRef = useRef(0)

  const uploadFiles = useCallback(
    async (allFiles: File[], voice?: Pick<PendingComposerFile, 'durationMs' | 'waveform'>) => {
      if (!uploadUrl) {
        toast.error('Upload not available')
        return
      }

      const files = allFiles.filter((file) => {
        if (file.size <= MAX_UPLOAD_BYTES) return true
        toast.error(
          `"${file.name}" is too large (${formatFileSize(file.size)}). The maximum file size is 100 MB.`,
        )
        return false
      })
      if (files.length === 0) return

      const store = useComposerAttachmentsStore.getState()
      const prefix = Date.now()
      const uploads = files.map((file) => ({
        file,
        pending: createPendingUpload(file, `upload-${prefix}-${nextUploadIdRef.current++}`),
      }))

      store.addFiles(
        scopeKey,
        uploads.map(({ pending }) => pending),
      )

      let currentName = ''
      try {
        for (const { file, pending } of uploads) {
          currentName = file.name
          const formData = new FormData()
          formData.append('file', file)
          const res = await api.post(uploadUrl, formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
            onUploadProgress: (progressEvent) => {
              const progress = Math.round((progressEvent.progress ?? 0) * 100)
              store.setProgress(scopeKey, pending.fileId, progress)
            },
          })

          store.replaceFile(scopeKey, pending.fileId, { ...res.data.data, ...voice })
          revokePendingPreview(pending)
        }
      } catch (err) {
        store.removeFiles(scopeKey, new Set(uploads.map(({ pending }) => pending.fileId)))
        toast.error(uploadErrorMessage(err, currentName))
      }
    },
    [uploadUrl, scopeKey],
  )

  const removePendingFile = useCallback(
    (fileId: string) => useComposerAttachmentsStore.getState().removeFile(scopeKey, fileId),
    [scopeKey],
  )

  const clearPendingFiles = useCallback(
    () => useComposerAttachmentsStore.getState().clearScope(scopeKey),
    [scopeKey],
  )

  return {
    pendingFiles,
    uploading,
    uploadFiles,
    removePendingFile,
    clearPendingFiles,
  }
}
