import type { MessageInput } from './import.service'
import { safeImportFileName } from './import.remote-file'

export const WITHHELD_BY_FIVERR = '(Message withheld by Fiverr)'

type FiverrImportFile = {
  name: string
  url?: string | null
  mimeType?: string | null
}

export type FiverrImportMessage = {
  id: string
  senderUsername: string
  text: string | null
  sentAt: string
  files?: FiverrImportFile[]
}

export type FiverrMessageDraft = {
  input: MessageInput
  downloadable: FiverrImportFile[]
}

export function sameFiverrUser(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase()
}

export function buildFiverrMessageDrafts(messages: FiverrImportMessage[]): FiverrMessageDraft[] {
  return [...messages]
    .sort((a, b) => Date.parse(a.sentAt) - Date.parse(b.sentAt))
    .map((msg) => {
      const files = (msg.files ?? []).map((f) => ({ ...f, name: safeImportFileName(f.name) }))
      const downloadable = files.filter((f) => !!f.url)
      const unavailable = files.filter((f) => !f.url)
      const attachmentRefs = [...downloadable, ...unavailable].map((f) => f.name)
      const text = msg.text?.trim() ?? ''
      const content = text || (msg.text === null && !files.length ? WITHHELD_BY_FIVERR : '')
      const input: MessageInput = {
        senderName: msg.senderUsername,
        content,
        sentAt: new Date(msg.sentAt).toISOString(),
        confidence: 'HIGH',
        platform: 'FIVERR',
        messageType: !content && files.length ? 'FILE' : 'TEXT',
        externalMessageId: msg.id,
        ...(attachmentRefs.length && { attachmentRefs }),
      }
      return { input, downloadable }
    })
}

export function externalIdOf(metadata: unknown): string | null {
  if (!metadata || typeof metadata !== 'object') return null
  const id = (metadata as Record<string, unknown>).externalMessageId
  return typeof id === 'string' ? id : null
}
