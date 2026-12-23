import { beforeEach, expect, it, vi } from 'vitest'
const graph = vi.hoisted(() => vi.fn())
const rows = vi.hoisted(() => new Map<string, Record<string, unknown>>())
vi.mock('../../shared/lib/logger', () => ({ logger: { warn: vi.fn() } }))
const db = vi.hoisted(() => ({
  teamsOAuthState: { deleteMany: vi.fn() },
  teamsChat: { findUnique: vi.fn(), updateMany: vi.fn(), findMany: vi.fn() },
  teamsChatSource: { findMany: vi.fn() },
  teamsMessage: { upsert: vi.fn() },
}))
vi.mock('../../shared/lib/prisma', () => ({
  prisma: { ...db, $transaction: (run: (tx: unknown) => unknown) => run(db) },
}))
vi.mock('./teams-graph', () => ({ teamsGraph: graph }))
import { syncTeamsChat, syncTeamsChats } from './teams-sync'
import { TeamsError } from './teams-policy'
const message = {
  id: 'message',
  createdDateTime: '2026-11-01T00:00:00Z',
  body: { contentType: 'html', content: '<b>Hello</b>' },
  from: { user: { displayName: 'Client' } },
}
beforeEach(() => {
  vi.clearAllMocks()
  rows.clear()
  db.teamsChat.updateMany.mockResolvedValue({ count: 1 })
  db.teamsChat.findUnique.mockResolvedValue({
    id: 'chat',
    externalId: 'external',
    historyComplete: false,
  })
  db.teamsChatSource.findMany.mockResolvedValue([
    { connectionId: 'first' },
    { connectionId: 'second' },
  ])
  db.teamsMessage.upsert.mockImplementation(async (input) => {
    const key = input.where.chatId_externalId.externalId
    rows.set(key, { ...(rows.get(key) || input.create), ...input.update })
  })
  graph.mockResolvedValue({ value: [message, message] })
})
it('deduplicates provider messages and stores readable snapshots', async () => {
  await syncTeamsChat('chat')
  expect(rows.size).toBe(1)
  expect(rows.get('message')).toMatchObject({ author: 'Client', body: 'Hello', deleted: false })
  expect(
    db.teamsChat.updateMany.mock.calls.some(([input]) => input.data.historyComplete === true),
  ).toBe(true)
})
it('falls back to another employee when a source loses chat membership', async () => {
  graph
    .mockRejectedValueOnce(new TeamsError('Forbidden', 403))
    .mockResolvedValue({ value: [message] })
  await syncTeamsChat('chat')
  expect(graph.mock.calls.map((call) => call[0])).toEqual(['first', 'second'])
  expect(rows.size).toBe(1)
})
it('does not advance the watermark after a Microsoft failure', async () => {
  graph.mockRejectedValue(new TeamsError('Busy', 503))
  await syncTeamsChat('chat')
  expect(db.teamsChat.updateMany.mock.calls.some(([input]) => input.data.watermark)).toBe(false)
  expect(rows.size).toBe(0)
})
it('stops after four pages and saves a continuation without claiming complete history', async () => {
  graph.mockResolvedValue({
    value: [message],
    '@odata.nextLink': 'https://graph.microsoft.com/v1.0/chats/external/messages?$skiptoken=next',
  })
  await syncTeamsChat('chat')
  expect(graph).toHaveBeenCalledTimes(4)
  expect(db.teamsChat.updateMany.mock.calls.filter(([input]) => input.data.nextLink).length).toBe(4)
  expect(
    db.teamsChat.updateMany.mock.calls.some(([input]) => input.data.historyComplete === true),
  ).toBe(false)
})
it('does not import when another process holds the lease', async () => {
  db.teamsChat.updateMany.mockResolvedValueOnce({ count: 0 })
  await syncTeamsChat('chat')
  expect(graph).not.toHaveBeenCalled()
})

it('gives later chats a turn even when the oldest hundred always fail', async () => {
  const candidates = Array.from({ length: 101 }, (_, index) => ({
    id: `chat-${index}`,
    lastAttemptAt: null as Date | null,
  }))
  db.teamsChat.findMany.mockImplementation(async (input) =>
    candidates
      .slice()
      .sort((a, b) =>
        input.orderBy.lastAttemptAt
          ? (a.lastAttemptAt?.getTime() ?? 0) - (b.lastAttemptAt?.getTime() ?? 0)
          : 0,
      )
      .slice(0, input.take),
  )
  db.teamsChat.updateMany.mockImplementation(async (input) => {
    const row = candidates.find((candidate) => candidate.id === input.where.id)
    if (row && input.data.lastAttemptAt) row.lastAttemptAt = input.data.lastAttemptAt
    return { count: 1 }
  })
  graph.mockRejectedValue(new TeamsError('Busy', 503))
  await syncTeamsChats()
  await syncTeamsChats()
  expect(db.teamsChat.findUnique.mock.calls.some(([input]) => input.where.id === 'chat-100')).toBe(
    true,
  )
})
