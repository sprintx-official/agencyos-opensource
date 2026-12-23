import { beforeEach, expect, it, vi } from 'vitest'
const tx = vi.hoisted(() => ({
  account: { findFirst: vi.fn() },
  project: { findFirst: vi.fn() },
  teamsConnection: { findUnique: vi.fn() },
  teamsChat: { upsert: vi.fn(), findFirst: vi.fn() },
  teamsChatSource: { upsert: vi.fn(), deleteMany: vi.fn() },
}))
const graph = vi.hoisted(() => vi.fn())
vi.mock('../../shared/lib/prisma', () => ({
  prisma: { ...tx, $transaction: (run: (db: unknown) => unknown) => run(tx) },
}))
vi.mock('./teams-graph', () => ({ teamsGraph: graph }))
import { discoverTeamsChats, linkTeamsChat, removeTeamsSource } from './teams.service'
const user = { userId: 'employee', role: 'BD' }
beforeEach(() => {
  vi.clearAllMocks()
  tx.account.findFirst.mockResolvedValue({ id: 'account' })
  tx.teamsConnection.findUnique.mockResolvedValue({ id: 'connection', microsoftUserId: 'ms-staff' })
  graph.mockResolvedValue({ id: 'external', chatType: 'group', topic: 'Client chat' })
  tx.teamsChat.upsert.mockResolvedValue({ id: 'chat', accountId: 'account', projectId: null })
})
it('denies linking a chat to an inaccessible account before reading Microsoft', async () => {
  tx.account.findFirst.mockResolvedValue(null)
  await expect(linkTeamsChat(user, { accountId: 'account', chatId: 'external' })).rejects.toThrow(
    'not found',
  )
  expect(graph).not.toHaveBeenCalled()
})
it('adds an employee source to the same canonical chat without changing its destination', async () => {
  await linkTeamsChat(user, { accountId: 'account', chatId: 'external' })
  expect(tx.teamsChat.upsert.mock.calls[0][0].where).toEqual({ externalId: 'external' })
  expect(tx.teamsChatSource.upsert.mock.calls[0][0].create).toEqual({
    chatId: 'chat',
    connectionId: 'connection',
  })
})
it('does not move an already linked chat into another client account', async () => {
  tx.teamsChat.upsert.mockResolvedValue({ id: 'chat', accountId: 'other', projectId: null })
  await expect(linkTeamsChat(user, { accountId: 'account', chatId: 'external' })).rejects.toThrow(
    'already linked',
  )
  expect(tx.teamsChatSource.upsert).not.toHaveBeenCalled()
})
it('discovers group and one-to-one chats with participant names, excluding meetings', async () => {
  graph.mockResolvedValue({
    value: [
      {
        id: 'direct',
        chatType: 'oneOnOne',
        members: [
          { userId: 'ms-staff', displayName: 'Connected Employee' },
          { userId: 'ms-client', displayName: 'Alex Client' },
        ],
      },
      { id: 'group', chatType: 'group', topic: 'Client project' },
      { id: 'meeting', chatType: 'meeting', topic: 'Weekly meeting' },
    ],
    '@odata.nextLink': 'next-page',
  })
  expect(await discoverTeamsChats(user)).toMatchObject({
    items: [
      { id: 'direct', title: 'Alex Client', chatType: 'oneOnOne' },
      { id: 'group', title: 'Client project', chatType: 'group' },
    ],
    cursor: 'next-page',
  })
  expect(graph.mock.calls[0][1]).toContain('$expand=members')
})
it('links a one-to-one client chat using the same canonical source and destination', async () => {
  graph.mockResolvedValue({
    id: 'external',
    chatType: 'oneOnOne',
    members: [
      { userId: 'ms-staff', displayName: 'Connected Employee' },
      { userId: 'ms-client', displayName: 'Alex Client' },
    ],
  })
  await linkTeamsChat(user, { accountId: 'account', chatId: 'external' })
  expect(tx.teamsChat.upsert.mock.calls[0][0].create).toMatchObject({
    title: 'Alex Client',
    accountId: 'account',
  })
  expect(tx.teamsChatSource.upsert).toHaveBeenCalledOnce()
})
it('gives unnamed direct chats a safe fallback title', async () => {
  graph.mockResolvedValue({ value: [{ id: 'direct', chatType: 'oneOnOne' }] })
  expect((await discoverTeamsChats(user)).items[0].title).toBe('One-to-one Teams chat')
})
it.each(['meeting', 'unknownFutureValue'])('rejects unsupported %s chats', async (chatType) => {
  graph.mockResolvedValue({ id: 'external', chatType })
  await expect(linkTeamsChat(user, { accountId: 'account', chatId: 'external' })).rejects.toThrow(
    'group and one-to-one',
  )
  expect(tx.teamsChat.upsert).not.toHaveBeenCalled()
})
it('rejects a mismatched provider chat ID before storing a direct chat', async () => {
  graph.mockResolvedValue({ id: 'other', chatType: 'oneOnOne' })
  await expect(linkTeamsChat(user, { accountId: 'account', chatId: 'external' })).rejects.toThrow()
  expect(tx.teamsChatSource.upsert).not.toHaveBeenCalled()
})
it('stops only the current employee source', async () => {
  tx.teamsChat.findFirst.mockResolvedValue({ id: 'chat' })
  await removeTeamsSource(user, 'chat')
  expect(tx.teamsChatSource.deleteMany.mock.calls[0][0].where).toEqual({
    chatId: 'chat',
    connection: { userId: 'employee' },
  })
})
it('labels untitled groups with participants instead of the connected employee', async () => {
  graph.mockResolvedValue({
    value: [
      {
        id: 'group',
        chatType: 'group',
        topic: '  ',
        members: [
          { userId: 'ms-staff', displayName: 'Connected Employee' },
          { userId: 'client', displayName: 'Alex Client' },
          { userId: 'colleague', displayName: 'Sam Staff' },
        ],
      },
    ],
  })
  expect((await discoverTeamsChats(user)).items[0].title).toBe('Alex Client, Sam Staff')
})
it('keeps participant-based group titles concise', async () => {
  graph.mockResolvedValue({
    value: [
      {
        id: 'group',
        chatType: 'group',
        members: [
          { displayName: 'Alex' },
          { displayName: 'Sam' },
          { displayName: 'Taylor' },
          { displayName: 'Jordan' },
        ],
      },
    ],
  })
  expect((await discoverTeamsChats(user)).items[0].title).toBe('Alex, Sam, Taylor…')
})
it('keeps a fallback for group chats without a title or participant names', async () => {
  graph.mockResolvedValue({ value: [{ id: 'group', chatType: 'group' }] })
  expect((await discoverTeamsChats(user)).items[0].title).toBe('Unnamed group chat')
})
