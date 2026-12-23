export interface TeamsConnectionStatus {
  configured: boolean
  connected: boolean
  displayName?: string
  error?: string | null
}
export interface TeamsAvailableChat {
  chatType: 'group' | 'oneOnOne'
  id: string
  title: string
  webUrl: string | null
}
export interface TeamsChat {
  id: string
  title: string
  webUrl: string | null
  accountId: string | null
  projectId: string | null
  lastSyncedAt: string | null
  error: string | null
  historyComplete: boolean
  messageCount: number
  sourceCount: number
  account: { id: string; name: string } | null
  project: { id: string; name: string; status: string } | null
  lastMessage: { id: string; author: string; body: string; sentAt: string } | null
  connectedByMe: boolean
}
export interface TeamsMessage {
  id: string
  author: string
  body: string
  sentAt: string
  deleted: boolean
  hasAttachments: boolean
}
export interface TeamsDestination {
  accountId?: string
  projectId?: string
}
