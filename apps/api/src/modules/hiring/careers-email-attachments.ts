export const MAX_RESUME_BYTES = 25 * 1024 * 1024
export const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'

export interface GraphFileAttachment {
  '@odata.type': string
  id: string
  name: string
  contentType: string
  size: number
  isInline: boolean
}

const RESUME_NAME_RE = /(?:^|[^a-z0-9])(?:resume|cv|curriculum[\s_-]*vitae)(?:[^a-z0-9]|$)/i

export function isSupportedResumeAttachment(attachment: GraphFileAttachment): boolean {
  if (attachment['@odata.type'] !== '#microsoft.graph.fileAttachment') return false
  if (attachment.isInline || attachment.size < 0 || attachment.size > MAX_RESUME_BYTES) return false

  const name = attachment.name.toLowerCase()
  const mime = attachment.contentType.toLowerCase().split(';', 1)[0]?.trim()
  if (name.endsWith('.pdf'))
    return mime === 'application/pdf' || mime === 'application/octet-stream'
  if (name.endsWith('.docx')) return mime === DOCX_MIME || mime === 'application/octet-stream'
  return false
}

export function chooseDefaultAttachment(
  attachments: GraphFileAttachment[],
): GraphFileAttachment | null {
  const supported = attachments.filter(isSupportedResumeAttachment)
  return (
    supported.find((attachment) => RESUME_NAME_RE.test(attachment.name)) ?? supported[0] ?? null
  )
}
