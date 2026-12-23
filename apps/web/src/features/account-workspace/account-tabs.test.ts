import { describe, expect, it } from 'vitest'
import type { ConversationInfo } from '@/features/conversations/types'
import {
  ACCOUNT_SECTIONS,
  buildAccountTabs,
  defaultAccountTabKey,
  resolveAccountTab,
  tabKey,
} from './account-tabs'

function conv(overrides: Partial<ConversationInfo>): ConversationInfo {
  return {
    id: 'c1',
    type: 'IMPORTED',
    accountId: 'a1',
    accountContactId: null,
    projectId: null,
    platform: 'WHATSAPP',
    title: null,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    isPinned: false,
    account: { id: 'a1', name: 'Acme' },
    salesChannel: null,
    messageCount: 0,
    ...overrides,
  } as ConversationInfo
}

describe('buildAccountTabs', () => {
  it('puts external conversations before internal ones, then the sections', () => {
    const tabs = buildAccountTabs([
      conv({ id: 'internal-1', type: 'PROJECT_CHAT', projectId: 'p1', platform: 'INTERNAL' }),
      conv({ id: 'external-1', type: 'IMPORTED', platform: 'WHATSAPP' }),
    ])

    const kinds = tabs.map((t) => (t.kind === 'conversation' ? t.scope : 'section'))
    expect(kinds.slice(0, 2)).toEqual(['external', 'internal'])
    expect(tabs.filter((t) => t.kind === 'section')).toHaveLength(ACCOUNT_SECTIONS.length)
  })

  it('orders conversations within a scope by most recent message first', () => {
    const tabs = buildAccountTabs([
      conv({
        id: 'older',
        lastMessage: {
          id: 'm1',
          content: '',
          sentAt: '2026-01-01T00:00:00Z',
          senderType: 'TEAM_MEMBER',
        },
      }),
      conv({
        id: 'newer',
        lastMessage: {
          id: 'm2',
          content: '',
          sentAt: '2026-02-01T00:00:00Z',
          senderType: 'TEAM_MEMBER',
        },
      }),
    ])

    const conversationIds = tabs.filter((t) => t.kind === 'conversation').map((t) => t.id)
    expect(conversationIds).toEqual(['newer', 'older'])
  })

  it('falls back to the conversation createdAt when it has no messages', () => {
    const tabs = buildAccountTabs([
      conv({ id: 'no-messages', createdAt: '2026-03-01T00:00:00Z' }),
      conv({
        id: 'has-message',
        createdAt: '2026-01-01T00:00:00Z',
        lastMessage: {
          id: 'm',
          content: '',
          sentAt: '2026-02-01T00:00:00Z',
          senderType: 'TEAM_MEMBER',
        },
      }),
    ])

    const conversationIds = tabs.filter((t) => t.kind === 'conversation').map((t) => t.id)
    expect(conversationIds).toEqual(['no-messages', 'has-message'])
  })

  it('labels a conversation by title, contact, project, then platform', () => {
    const tabs = buildAccountTabs([
      conv({ id: 'a', title: 'Kickoff thread' }),
      conv({ id: 'b', accountContact: { id: 'ct', name: 'Dana' } }),
      conv({
        id: 'c',
        type: 'PROJECT_CHAT',
        projectId: 'p',
        project: { id: 'p', name: 'Redesign', status: 'ACTIVE' },
        platform: 'INTERNAL',
      }),
      conv({ id: 'd', platform: 'UPWORK' }),
    ])
    const labelOf = (id: string) => tabs.find((tab) => tab.id === id)?.label

    expect(labelOf('a')).toBe('Kickoff thread')
    expect(labelOf('b')).toBe('Dana')
    expect(labelOf('c')).toBe('Redesign')
    expect(labelOf('d')).toBe('Upwork')
  })
})

describe('tab keys', () => {
  it('round-trips a conversation tab through its url key', () => {
    const tabs = buildAccountTabs([conv({ id: 'c9' })])
    const key = tabKey(tabs[0])

    expect(key).toBe('conv:c9')
    expect(resolveAccountTab(key, tabs)?.id).toBe('c9')
  })

  it('defaults to the most recent conversation', () => {
    const tabs = buildAccountTabs([
      conv({
        id: 'older',
        lastMessage: {
          id: 'm1',
          content: '',
          sentAt: '2026-01-01T00:00:00Z',
          senderType: 'TEAM_MEMBER',
        },
      }),
      conv({
        id: 'newer',
        lastMessage: {
          id: 'm2',
          content: '',
          sentAt: '2026-02-01T00:00:00Z',
          senderType: 'TEAM_MEMBER',
        },
      }),
    ])

    expect(defaultAccountTabKey(tabs)).toBe('conv:newer')
  })

  it('defaults to overview when the account has no conversations', () => {
    expect(defaultAccountTabKey(buildAccountTabs([]))).toBe('overview')
  })

  it('falls back to the default tab for an unknown or stale key', () => {
    const tabs = buildAccountTabs([conv({ id: 'c1' })])
    expect(resolveAccountTab('conv:deleted', tabs)?.id).toBe('c1')
    expect(resolveAccountTab(null, tabs)?.id).toBe('c1')
  })
})

it('resolves Teams as an account workspace section', () => {
  const tab = resolveAccountTab('teams', buildAccountTabs([]))
  expect(tab).toEqual({ kind: 'section', id: 'teams', label: 'Teams' })
})
