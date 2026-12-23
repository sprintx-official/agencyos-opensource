export const DOCX_MIME_TYPE =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
export const MAX_DOCX_AUTO_PREVIEW_BYTES = 25 * 1024 * 1024
export const MAX_DOCX_PREVIEW_BYTES = 75 * 1024 * 1024

const GENERIC_MIMES = new Set(['', 'application/octet-stream', 'application/zip'])
const TEXT_APPLICATION_MIMES = new Set([
  'application/json',
  'application/xml',
  'application/javascript',
  'application/typescript',
  'application/x-yaml',
  'application/x-sh',
])

export type FilePreviewKind = 'image' | 'pdf' | 'video' | 'audio' | 'text' | 'docx'

export interface PreviewFile {
  fileId: string
  fileName: string
  fileSize?: number
  mimeType: string
  url: string
  isLocal?: boolean
  canCopyImage?: boolean
}

export function getFilePreviewKind(
  file: Pick<PreviewFile, 'fileName' | 'mimeType'>,
): FilePreviewKind | null {
  const mime = file.mimeType.toLowerCase()
  if (
    mime === DOCX_MIME_TYPE ||
    (GENERIC_MIMES.has(mime) && file.fileName.toLowerCase().endsWith('.docx'))
  ) {
    return 'docx'
  }
  if (mime.startsWith('image/')) return 'image'
  if (mime === 'application/pdf') return 'pdf'
  if (mime.startsWith('video/')) return 'video'
  if (mime.startsWith('audio/')) return 'audio'
  if (mime.startsWith('text/') || TEXT_APPLICATION_MIMES.has(mime)) return 'text'
  return null
}
