import { getFilePreviewKind } from '@/shared/components/file-preview/file-preview-types'

export interface PendingComposerFile {
  fileId: string
  fileName: string
  fileSize: number
  mimeType: string
  previewUrl?: string
  localPreviewUrl?: string
  uploading?: boolean
  progress?: number
  durationMs?: number
  waveform?: number[]
}

export type ComposerFileAttachment = Pick<
  PendingComposerFile,
  'fileId' | 'fileName' | 'fileSize' | 'mimeType' | 'durationMs' | 'waveform'
>

export function isPreviewableComposerFile(
  file: Pick<PendingComposerFile, 'fileName' | 'mimeType'>,
) {
  return (
    file.mimeType.startsWith('image/') ||
    file.mimeType.startsWith('video/') ||
    file.mimeType === 'application/pdf' ||
    file.mimeType === 'text/markdown' ||
    file.mimeType === 'text/x-markdown' ||
    file.fileName.toLowerCase().endsWith('.md') ||
    getFilePreviewKind(file) === 'docx'
  )
}

export function createPendingUpload(
  file: File,
  fileId: string,
  createObjectUrl: (file: Blob) => string = URL.createObjectURL,
): PendingComposerFile {
  const localPreviewUrl = isPreviewableComposerFile({ fileName: file.name, mimeType: file.type })
    ? createObjectUrl(file)
    : undefined

  return {
    fileId,
    fileName: file.name,
    fileSize: file.size,
    mimeType: file.type,
    previewUrl: localPreviewUrl,
    localPreviewUrl,
    uploading: true,
    progress: 0,
  }
}

export function replacePendingUpload(
  files: PendingComposerFile[],
  fileId: string,
  uploaded: PendingComposerFile,
): PendingComposerFile[] {
  return files.map((file) => (file.fileId === fileId ? uploaded : file))
}

export function updatePendingUploadProgress(
  files: PendingComposerFile[],
  fileId: string,
  progress: number,
): PendingComposerFile[] {
  return files.map((file) => (file.fileId === fileId ? { ...file, progress } : file))
}

export function revokePendingPreview(
  file: PendingComposerFile,
  revokeObjectUrl: (url: string) => void = URL.revokeObjectURL,
): void {
  if (file.localPreviewUrl) revokeObjectUrl(file.localPreviewUrl)
}

export function readyFileAttachments(files: PendingComposerFile[]): ComposerFileAttachment[] {
  return files
    .filter((file) => !file.uploading)
    .map(({ fileId, fileName, fileSize, mimeType, durationMs, waveform }) => ({
      fileId,
      fileName,
      fileSize,
      mimeType,
      ...(durationMs ? { durationMs } : {}),
      ...(waveform?.length ? { waveform } : {}),
    }))
}
