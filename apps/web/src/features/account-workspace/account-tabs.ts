import { platformStyle } from '@/shared/lib/constants'
import type { ConversationInfo } from '@/features/conversations/types'

type AccountSection =
  | 'overview'
  | 'tasks'
  | 'meetings'
  | 'projects'
  | 'opportunities'
  | 'teams'
  | 'files'
  | 'docs'
  | 'vault'

export const ACCOUNT_SECTIONS: { id: AccountSection; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'tasks', label: 'Tasks' },
  { id: 'meetings', label: 'Meetings' },
  { id: 'projects', label: 'Projects' },
  { id: 'opportunities', label: 'Opportunities' },
  { id: 'teams', label: 'Teams' },
  { id: 'files', label: 'Files' },
  { id: 'docs', label: 'Docs' },
  { id: 'vault', label: 'Vault' },
]

export type AccountTab =
  | {
      kind: 'conversation'
      id: string
      label: string
      scope: 'external' | 'internal'
      conversation: ConversationInfo
    }
  | { kind: 'section'; id: AccountSection; label: string }

const INTERNAL_TYPES = new Set(['PROJECT_CHAT', 'CHANNEL', 'DIRECT'])

function conversationActivityAt(conversation: ConversationInfo): number {
  return new Date(conversation.lastMessage?.sentAt ?? conversation.createdAt).getTime()
}

function conversationLabel(conversation: ConversationInfo): string {
  if (conversation.title) return conversation.title
  if (conversation.accountContact?.name) return conversation.accountContact.name
  if (conversation.project?.name) return conversation.project.name
  const platform = conversation.platform ?? ''
  return platformStyle[platform as keyof typeof platformStyle]?.label ?? platform ?? 'Chat'
}

export function buildAccountTabs(conversations: ConversationInfo[]): AccountTab[] {
  const toTab = (conversation: ConversationInfo): AccountTab => ({
    kind: 'conversation',
    id: conversation.id,
    label: conversationLabel(conversation),
    scope: INTERNAL_TYPES.has(conversation.type) ? 'internal' : 'external',
    conversation,
  })

  const byRecency = [...conversations].sort(
    (a, b) => conversationActivityAt(b) - conversationActivityAt(a),
  )
  const tabs = byRecency.map(toTab)

  return [
    ...tabs.filter((tab) => tab.kind === 'conversation' && tab.scope === 'external'),
    ...tabs.filter((tab) => tab.kind === 'conversation' && tab.scope === 'internal'),
    ...ACCOUNT_SECTIONS.map(
      (section): AccountTab => ({ kind: 'section', id: section.id, label: section.label }),
    ),
  ]
}

export function tabKey(tab: AccountTab): string {
  return tab.kind === 'conversation' ? `conv:${tab.id}` : tab.id
}

export function defaultAccountTabKey(tabs: AccountTab[]): string {
  const firstConversation = tabs.find((tab) => tab.kind === 'conversation')
  return firstConversation ? tabKey(firstConversation) : 'overview'
}

export function resolveAccountTab(key: string | null, tabs: AccountTab[]): AccountTab | null {
  const match = tabs.find((tab) => tabKey(tab) === key)
  if (match) return match
  return tabs.find((tab) => tabKey(tab) === defaultAccountTabKey(tabs)) ?? null
}
