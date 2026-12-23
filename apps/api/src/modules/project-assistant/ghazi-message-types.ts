export interface RecentMessage {
  id: string
  senderId: string | null
  senderName: string
  senderType: string
  content: string
  metadata: unknown
}

export interface RecentMessageRow {
  id: string
  senderId: string | null
  senderType: string
  content: string
  metadata: unknown
  sender: { firstName: string; lastName: string } | null
}
