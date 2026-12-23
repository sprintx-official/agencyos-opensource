import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
const provider = vi.hoisted(() => ({ count: 1 }))
vi.mock('./teams-graph', () => ({
  teamsGraph: async (_id: string, resource: string) =>
    resource.includes('/messages')
      ? {
          value: Array.from({ length: provider.count }, (_, index) => ({
            id: `message-${index}`,
            body: { contentType: 'html', content: '<p>Client update</p>' },
            createdDateTime: '2026-11-01T00:00:00Z',
            from: { user: { displayName: 'Client' } },
          })),
        }
      : {
          id: decodeURIComponent(resource.split('/')[2].split('?')[0]),
          topic: 'Integration group',
          chatType: resource.includes('-direct') ? 'oneOnOne' : 'group',
          members: [{ userId: 'client-ms', displayName: 'Direct client' }],
        },
}))
import { prismaHard } from '../../shared/lib/prisma'
import { getTeamsMessages, linkTeamsChat, listTeamsChats } from './teams.service'
import { syncTeamsChat } from './teams-sync'
const enabled = process.env.TEAMS_INTEGRATION_TESTS === '1'
const owner = { userId: randomUUID(), role: 'OWNER' }
const bd = { userId: randomUUID(), role: 'BD' }
const builder = { userId: randomUUID(), role: 'BUILDER' }
const accountId = randomUUID(),
  otherAccountId = randomUUID(),
  projectId = randomUUID()
const externalId = `19:${randomUUID()}@thread.v2`
beforeAll(async () => {
  if (!enabled) return
  for (const user of [owner, bd, builder]) {
    await prismaHard.user.create({
      data: {
        id: user.userId,
        email: `teams-${user.userId}@qa.invalid`,
        passwordHash: 'not-a-login',
        firstName: 'Teams',
        lastName: 'Integration',
        role: user.role as 'OWNER' | 'BD' | 'BUILDER',
      },
    })
    await prismaHard.teamsConnection.create({
      data: {
        userId: user.userId,
        microsoftUserId: user.userId,
        displayName: 'Staff',
        encryptedAccessToken: 'unused',
        encryptedRefreshToken: 'unused',
        expiresAt: new Date(),
      },
    })
  }
  await prismaHard.account.createMany({
    data: [
      { id: accountId, name: 'Teams integration', createdById: bd.userId },
      { id: otherAccountId, name: 'Teams integration moved', createdById: owner.userId },
    ],
  })
  await prismaHard.project.create({
    data: {
      id: projectId,
      name: 'Teams project',
      accountId,
      createdById: owner.userId,
      members: {
        create: { userId: builder.userId, role: 'LEAD_BUILDER', assignedById: owner.userId },
      },
    },
  })
}, 60000)
afterAll(async () => {
  if (!enabled) return
  await prismaHard.projectMember.deleteMany({ where: { projectId } })
  await prismaHard.project.deleteMany({ where: { id: projectId } })
  await prismaHard.account.deleteMany({ where: { id: { in: [accountId, otherAccountId] } } })
  await prismaHard.user.deleteMany({
    where: { id: { in: [owner.userId, bd.userId, builder.userId] } },
  })
  await prismaHard.$disconnect()
}, 60000)
it.skipIf(!enabled)(
  'shares multiple scoped chats and imports each provider message once across staff',
  async () => {
    const first = await linkTeamsChat(bd, { accountId, chatId: externalId })
    const duplicate = await linkTeamsChat(owner, { accountId, chatId: externalId })
    expect(first.id).toBe(duplicate.id)
    await expect(
      linkTeamsChat(owner, { accountId: otherAccountId, chatId: externalId }),
    ).rejects.toThrow('already linked')
    expect(await prismaHard.teamsChatSource.count({ where: { chatId: first.id } })).toBe(2)
    const projectChat = await linkTeamsChat(builder, { projectId, chatId: `${externalId}-project` })
    expect((await listTeamsChats(owner, { accountId })).length).toBe(2)
    expect((await listTeamsChats(builder, { projectId })).map((chat) => chat.id)).toEqual([
      projectChat.id,
    ])
    await expect(getTeamsMessages(builder, first.id, 1)).rejects.toThrow('not found')
    await syncTeamsChat(first.id)
    await syncTeamsChat(first.id)
    const messages = await getTeamsMessages(owner, first.id, 1)
    expect(messages.items).toHaveLength(1)
    expect(messages.items[0].body).toBe('Client update')
    const summary = (await listTeamsChats(owner, { accountId })).find(
      (chat) => chat.id === first.id,
    )!
    expect(summary.account).toEqual({ id: accountId, name: 'Teams integration' })
    expect(summary.lastMessage).toMatchObject({ id: messages.items[0].id, body: 'Client update' })
    const synced = await prismaHard.teamsChat.findUniqueOrThrow({ where: { id: first.id } })
    expect(synced.historyComplete).toBe(true)
    expect(synced.leaseId).toBeNull()
    await prismaHard.project.update({
      where: { id: projectId },
      data: { accountId: otherAccountId },
    })
    expect((await listTeamsChats(owner, { accountId })).map((chat) => chat.id)).toEqual([first.id])
    expect(
      (await listTeamsChats(owner, { accountId: otherAccountId })).map((chat) => chat.id),
    ).toEqual([projectChat.id])
    const moved = (await listTeamsChats(owner, { accountId: otherAccountId }))[0]
    expect(moved.accountId).toBe(otherAccountId)
    expect(moved.account?.name).toBe('Teams integration moved')
    expect(moved.project?.id).toBe(projectId)
  },
  60000,
)

it.skipIf(!enabled)(
  'persists an employee authorization with encrypted tokens and consumes its state once',
  async () => {
    vi.stubEnv('MICROSOFT_TENANT_ID', 'acme')
    vi.stubEnv('MICROSOFT_CLIENT_ID', 'test-client')
    vi.stubEnv('MICROSOFT_CLIENT_SECRET', 'test-secret')
    vi.stubEnv('TEAMS_CALLBACK_URL', 'https://api.test/api/v1/microsoft-teams/callback')
    vi.stubEnv('TEAMS_TOKEN_STORE_KEY', 'integration-token-key-with-32-characters')
    vi.stubEnv('FRONTEND_URL', 'https://os.test')
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({
            access_token: 'new-access',
            refresh_token: 'new-refresh',
            expires_in: 3600,
            scope: 'Chat.Read User.Read',
          }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ id: owner.userId, displayName: 'Connected staff' }),
        }),
    )
    const { beginTeamsAuthorization, completeTeamsAuthorization } = await import('./teams-oauth')
    const { decryptTeamsToken } = await import('./teams-config')
    const result = await beginTeamsAuthorization(owner.userId)
    const state = new URL(result.authorizationUrl).searchParams.get('state')!
    expect(await completeTeamsAuthorization(state, 'code', state)).toBe(
      'https://os.test/settings?teams=connected',
    )
    const connection = await prismaHard.teamsConnection.findUniqueOrThrow({
      where: { userId: owner.userId },
    })
    expect(connection.encryptedAccessToken).not.toContain('new-access')
    expect(decryptTeamsToken(connection.encryptedRefreshToken)).toBe('new-refresh')
    await expect(completeTeamsAuthorization(state, 'code', state)).rejects.toThrow('expired')
  },
  60000,
)

it.skipIf(!enabled)(
  'commits a full fifty-message provider page on the dev database',
  async () => {
    provider.count = 50
    try {
      const chat = await linkTeamsChat(owner, { accountId, chatId: `${externalId}-large` })
      await syncTeamsChat(chat.id)
      const stored = await prismaHard.teamsChat.findUniqueOrThrow({ where: { id: chat.id } })
      expect(stored.error).toBeNull()
      expect(await prismaHard.teamsMessage.count({ where: { chatId: chat.id } })).toBe(50)
    } finally {
      provider.count = 1
    }
  },
  60000,
)

it.skipIf(!enabled)(
  'imports a linked one-to-one client chat into the account once',
  async () => {
    provider.count = 1
    const linked = await linkTeamsChat(owner, { accountId, chatId: `${externalId}-direct` })
    await syncTeamsChat(linked.id)
    await syncTeamsChat(linked.id)
    const chat = (await listTeamsChats(owner, { accountId })).find((item) => item.id === linked.id)!
    expect(chat.title).toBe('Direct client')
    expect(chat.messageCount).toBe(1)
    expect((await getTeamsMessages(owner, linked.id, 1)).items[0].body).toBe('Client update')
  },
  60000,
)
