import { expect, it } from 'vitest'
import type { TeamsChat, TeamsMessage } from '@agencyos/types'
import { teamsConversation, teamsDisplayMessage, mergeTeamsPages } from './teams-presentation'
const chat = {
  id: 'chat',
  title: 'Client group',
  accountId: 'a',
  projectId: 'p',
  account: { id: 'a', name: 'Client' },
  project: { id: 'p', name: 'App', status: 'ACTIVE' },
  webUrl: 'https://teams.microsoft.com/l/chat/x',
  lastSyncedAt: '2026-11-05T00:00:00Z',
  messageCount: 12,
  lastMessage: { id: 'm', author: 'Client', body: 'Latest update', sentAt: '2026-11-04T00:00:00Z' },
} as TeamsChat
const message: TeamsMessage = {
  id: 'm',
  author: 'Alex Staff',
  body: 'Hello',
  sentAt: '2026-11-04T00:00:00Z',
  deleted: false,
  hasAttachments: false,
}
it('presents Teams as a distinct imported conversation with project/account provenance', () => {
  expect(teamsConversation(chat)).toMatchObject({
    id: 'teams:chat',
    teamsChatId: 'chat',
    type: 'IMPORTED',
    platform: 'TEAMS',
    title: 'Client group',
    account: chat.account,
    project: chat.project,
    lastMessage: { content: 'Latest update' },
  })
})
it('uses the normal team-message shape only for an unambiguous staff name', () => {
  const staff = { id: 'u', role: 'BUILDER', firstName: 'Alex', lastName: 'Staff', avatarUrl: null }
  expect(teamsDisplayMessage(message, teamsConversation(chat), [staff])).toMatchObject({
    senderType: 'TEAM_MEMBER',
    senderId: 'u',
    sender: staff,
    content: 'Hello',
  })
  expect(
    teamsDisplayMessage(message, teamsConversation(chat), [{ ...staff, role: 'CLIENT' }])
      .senderType,
  ).toBe('CLIENT_CONTACT')
  expect(
    teamsDisplayMessage(message, teamsConversation(chat), [staff, { ...staff, id: 'other' }]),
  ).toMatchObject({
    senderType: 'CLIENT_CONTACT',
    senderId: null,
    externalSenderName: 'Alex Staff',
  })
})
it('renders provider deletion markers without revealing deleted text', () => {
  expect(
    teamsDisplayMessage({ ...message, deleted: true }, teamsConversation(chat), []),
  ).toMatchObject({ content: 'Message deleted in Teams' })
})
it('deduplicates overlapping pages while keeping older and newer messages in order', () => {
  const older = { ...message, id: 'old', sentAt: '2026-11-01T00:00:00Z' }
  expect(
    mergeTeamsPages([
      { items: [message], totalPages: 2 },
      { items: [older, { ...message, body: 'Stale duplicate' }], totalPages: 2 },
    ]).map((m) => [m.id, m.body]),
  ).toEqual([
    ['old', 'Hello'],
    ['m', 'Hello'],
  ])
})
