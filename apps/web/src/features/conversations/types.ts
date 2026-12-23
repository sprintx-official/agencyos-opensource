import type { ConversationInfo, MessageInfo } from '@agencyos/types'

export type { ConversationInfo, MessageInfo }

export { relativeTimestamp } from '@/shared/lib/utils'

export function fullDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString([], {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  })
}

export function messageTime(dateStr: string): string {
  return new Date(dateStr).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
}

export function isSameDay(a: string, b: string): boolean {
  const da = new Date(a)
  const db = new Date(b)
  return (
    da.getFullYear() === db.getFullYear() &&
    da.getMonth() === db.getMonth() &&
    da.getDate() === db.getDate()
  )
}

export function getSenderName(msg: MessageInfo): string {
  if (msg.senderType === 'TEAM_MEMBER' && msg.sender) {
    return `${msg.sender.firstName} ${msg.sender.lastName}`.trim()
  }
  if (msg.senderType === 'CLIENT_CONTACT' && msg.accountContact) {
    return msg.accountContact.name
  }
  if (msg.externalSenderName) return msg.externalSenderName
  return 'Unknown'
}

export function getSenderKey(msg: MessageInfo): string {
  if (msg.senderId) return `tm:${msg.senderId}`
  if (msg.accountContactId) return `cc:${msg.accountContactId}`
  return `ext:${msg.externalSenderName ?? 'unknown'}`
}
