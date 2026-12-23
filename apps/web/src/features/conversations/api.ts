import { api } from '@/shared/lib/api'
import type { MessageInfo } from './types'
import { uploadImportAttachment } from './import-attachment-upload'

export { uploadImportAttachment }

export function deleteImportedConversation(id: string) {
  return api.delete(`/import/conversations/${id}`)
}

export async function insertFileMessage(params: {
  conversationId: string
  position: 'before' | 'after'
  anchorMsg: MessageInfo
  file: File
  onProgress?: (percent: number) => void
}): Promise<MessageInfo> {
  const { conversationId, position, anchorMsg, file, onProgress } = params
  const offset = position === 'before' ? -60000 : 60000
  const sentAt = new Date(new Date(anchorMsg.sentAt).getTime() + offset).toISOString()
  const useClientContact = anchorMsg.senderType === 'CLIENT_CONTACT' && !!anchorMsg.accountContactId
  const payload: Record<string, unknown> = {
    messageType: 'FILE',
    content: file.name,
    sentAt,
    senderType: useClientContact ? 'CLIENT_CONTACT' : 'TEAM_MEMBER',
  }
  if (useClientContact) payload.accountContactId = anchorMsg.accountContactId
  else if (anchorMsg.senderId) payload.senderId = anchorMsg.senderId
  if (anchorMsg.externalSenderName) payload.externalSenderName = anchorMsg.externalSenderName

  const res = await api.post(`/import/conversations/${conversationId}/messages`, payload)
  const newMsg = res.data.data as MessageInfo
  await uploadImportAttachment({ messageId: newMsg.id, file, onProgress })
  return newMsg
}

export async function fetchAttachmentDownloadUrl(attachmentId: string): Promise<string> {
  const res = await api.get(`/files/${attachmentId}/download`)
  const url = res.data?.data?.downloadUrl
  if (!url) throw new Error('No download URL')
  return url
}
