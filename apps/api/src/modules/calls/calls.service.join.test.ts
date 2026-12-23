import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  mocks,
  huddleCreateMock,
  huddleFindFirstMock,
  waitForSideEffects,
  applyDefaultMocks,
} from './calls.service.test-support'
import { prisma } from '../../shared/lib/prisma'
import { checkConversationAccess } from '../../shared/lib/conversation-access'
import { ringConversationMembers } from '../../shared/socket/call-broadcast'
import { mintAccessToken } from './calls.livekit-client'
import { markRecipientJoined } from './calls.incoming.service'
import { ensureHuddleStartedMessage } from './calls.huddle-state'
import { joinOrStartHuddle } from './calls.service'

describe('calls service lifecycle reliability - joinOrStartHuddle', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    applyDefaultMocks()
  })

  it('creates a new huddle with a stable non-empty LiveKit room id in the initial insert', async () => {
    const startedAt = new Date('2026-06-15T12:00:00.000Z')
    huddleFindFirstMock.mockResolvedValue(null)
    mocks.txFindFirst.mockResolvedValue(null)
    huddleCreateMock.mockImplementation(
      async ({
        data,
      }: {
        data: { id: string; conversationId: string; startedById: string; livekitRoom: string }
      }) => ({
        id: data.id,
        conversationId: data.conversationId,
        startedById: data.startedById,
        livekitRoom: data.livekitRoom,
        status: 'ACTIVE',
        startedAt,
      }),
    )
    vi.mocked(prisma.huddle.update).mockImplementation(
      async ({ data }: { data: { livekitRoom: string } }) => ({
        id: 'legacy-created-id',
        conversationId: 'conversation-1',
        startedById: 'user-1',
        livekitRoom: data.livekitRoom,
        status: 'ACTIVE',
        startedAt,
      }),
    )

    await joinOrStartHuddle({
      userId: 'user-1',
      role: 'OWNER',
      conversationId: 'conversation-1',
    })

    expect(huddleCreateMock).toHaveBeenCalledTimes(1)
    const createData = huddleCreateMock.mock.calls[0][0].data
    expect(createData.id).toEqual(expect.any(String))
    expect(createData.id).not.toBe('')
    expect(createData.livekitRoom).toBe(createData.id)
  })

  it('captures the conversation recording default when creating a huddle', async () => {
    const startedAt = new Date('2026-06-15T12:00:00.000Z')
    huddleFindFirstMock.mockResolvedValue(null)
    mocks.txFindFirst.mockResolvedValue(null)
    mocks.txConversationFindUniqueOrThrow.mockResolvedValue({
      recordHuddlesByDefault: true,
    })
    huddleCreateMock.mockImplementation(async ({ data }) => ({
      ...data,
      status: 'ACTIVE',
      startedAt,
    }))

    await joinOrStartHuddle({
      userId: 'user-1',
      role: 'OWNER',
      conversationId: 'conversation-1',
    })

    expect(huddleCreateMock).toHaveBeenCalledWith({
      data: expect.objectContaining({ autoRecord: true }),
      include: expect.any(Object),
    })
  })

  it('persists video only when creating a new huddle and returns the stored kind', async () => {
    const startedAt = new Date('2026-06-15T12:00:00.000Z')
    huddleFindFirstMock.mockResolvedValue(null)
    mocks.txFindFirst.mockResolvedValue(null)
    huddleCreateMock.mockImplementation(async ({ data }) => ({
      ...data,
      status: 'ACTIVE',
      startedAt,
    }))

    const result = await joinOrStartHuddle({
      userId: 'user-1',
      role: 'OWNER',
      conversationId: 'conversation-1',
      kind: 'video',
    })

    expect(huddleCreateMock).toHaveBeenCalledWith({
      data: expect.objectContaining({ callKind: 'VIDEO' }),
      include: expect.any(Object),
    })
    expect(result.huddle.callKind).toBe('video')
  })

  it('does not reread or rewrite the default when joining an active huddle', async () => {
    huddleFindFirstMock.mockResolvedValue({
      id: 'huddle-1',
      conversationId: 'conversation-1',
      startedById: 'host-1',
      livekitRoom: 'room-1',
      status: 'ACTIVE',
      startedAt: new Date('2026-06-15T12:00:00.000Z'),
      autoRecord: false,
      callKind: 'AUDIO',
    })

    const result = await joinOrStartHuddle({
      userId: 'user-1',
      role: 'OWNER',
      conversationId: 'conversation-1',
      kind: 'video',
    })

    expect(mocks.txConversationFindUniqueOrThrow).not.toHaveBeenCalled()
    expect(huddleCreateMock).not.toHaveBeenCalled()
    expect(result.huddle.callKind).toBe('audio')
  })

  it('does not ring project-chat members when a huddle starts', async () => {
    const startedAt = new Date('2026-06-15T12:00:00.000Z')
    huddleFindFirstMock.mockResolvedValue(null)
    mocks.txFindFirst.mockResolvedValue(null)
    vi.mocked(prisma.conversation.findUniqueOrThrow).mockResolvedValue({
      id: 'conversation-1',
      title: 'Project Alpha',
      projectId: 'project-1',
      accountId: 'account-1',
      type: 'PROJECT_CHAT',
      deletedAt: null,
      project: { name: 'Project Alpha' },
    })
    huddleCreateMock.mockImplementation(
      async ({
        data,
      }: {
        data: { id: string; conversationId: string; startedById: string; livekitRoom: string }
      }) => ({
        id: data.id,
        conversationId: data.conversationId,
        startedById: data.startedById,
        livekitRoom: data.livekitRoom,
        status: 'ACTIVE',
        startedAt,
      }),
    )

    await joinOrStartHuddle({
      userId: 'user-1',
      role: 'OWNER',
      conversationId: 'conversation-1',
    })

    await waitForSideEffects(() => {
      expect(ensureHuddleStartedMessage).toHaveBeenCalled()
      expect(prisma.huddle.update).toHaveBeenCalled()
    })
    expect(ringConversationMembers).not.toHaveBeenCalled()
    expect(ensureHuddleStartedMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        conversationId: 'conversation-1',
        platform: 'INTERNAL',
        projectId: 'project-1',
        accountId: 'account-1',
      }),
    )
  })

  it('does not ring channel members when a huddle starts', async () => {
    const startedAt = new Date('2026-06-15T12:00:00.000Z')
    huddleFindFirstMock.mockResolvedValue(null)
    mocks.txFindFirst.mockResolvedValue(null)
    vi.mocked(prisma.conversation.findUniqueOrThrow).mockResolvedValue({
      id: 'conversation-1',
      title: 'Team Channel',
      projectId: null,
      accountId: null,
      type: 'CHANNEL',
      deletedAt: null,
      project: null,
    })
    huddleCreateMock.mockImplementation(
      async ({
        data,
      }: {
        data: { id: string; conversationId: string; startedById: string; livekitRoom: string }
      }) => ({
        id: data.id,
        conversationId: data.conversationId,
        startedById: data.startedById,
        livekitRoom: data.livekitRoom,
        status: 'ACTIVE',
        startedAt,
      }),
    )

    await joinOrStartHuddle({
      userId: 'user-1',
      role: 'OWNER',
      conversationId: 'conversation-1',
    })

    await waitForSideEffects(() => {
      expect(ensureHuddleStartedMessage).toHaveBeenCalled()
      expect(prisma.huddle.update).toHaveBeenCalled()
    })
    expect(ringConversationMembers).not.toHaveBeenCalled()
    expect(ensureHuddleStartedMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        conversationId: 'conversation-1',
        platform: 'INTERNAL',
        projectId: null,
        accountId: null,
      }),
    )
  })

  it('rings direct-conversation members when a huddle starts', async () => {
    const startedAt = new Date('2026-06-15T12:00:00.000Z')
    huddleFindFirstMock.mockResolvedValue(null)
    mocks.txFindFirst.mockResolvedValue(null)
    huddleCreateMock.mockImplementation(
      async ({
        data,
      }: {
        data: { id: string; conversationId: string; startedById: string; livekitRoom: string }
      }) => ({
        id: data.id,
        conversationId: data.conversationId,
        startedById: data.startedById,
        livekitRoom: data.livekitRoom,
        status: 'ACTIVE',
        startedAt,
      }),
    )

    await joinOrStartHuddle({
      userId: 'user-1',
      role: 'OWNER',
      conversationId: 'conversation-1',
    })

    await waitForSideEffects(() => {
      expect(ringConversationMembers).toHaveBeenCalled()
    })
    expect(ringConversationMembers).toHaveBeenCalledWith(
      expect.anything(),
      {
        id: 'conversation-1',
        type: 'DIRECT',
        projectId: null,
        accountId: null,
        deletedAt: null,
      },
      { title: 'General', projectName: null },
      expect.objectContaining({
        conversationId: 'conversation-1',
        projectId: null,
        startedBy: { id: 'user-1', name: 'Ada Lovelace', avatarUrl: null },
      }),
      'user-1',
    )
  })

  it('rejects client portal users before conversation access can start an internal huddle', async () => {
    await expect(
      joinOrStartHuddle({
        userId: 'client-1',
        role: 'CLIENT',
        conversationId: 'conversation-1',
      }),
    ).rejects.toThrow('Calls are available to team members only')

    expect(checkConversationAccess).not.toHaveBeenCalled()
    expect(huddleCreateMock).not.toHaveBeenCalled()
  })

  it('does not start a new huddle when a targeted incoming huddle is no longer active', async () => {
    const startedAt = new Date('2026-06-15T12:00:00.000Z')
    huddleFindFirstMock.mockResolvedValue(null)
    mocks.txFindFirst.mockResolvedValue(null)
    vi.mocked(prisma.huddle.findUnique).mockResolvedValue(null)
    huddleCreateMock.mockImplementation(
      async ({
        data,
      }: {
        data: { id: string; conversationId: string; startedById: string; livekitRoom: string }
      }) => ({
        id: data.id,
        conversationId: data.conversationId,
        startedById: data.startedById,
        livekitRoom: data.livekitRoom,
        status: 'ACTIVE',
        startedAt,
      }),
    )

    await expect(
      joinOrStartHuddle({
        userId: 'user-1',
        role: 'OWNER',
        conversationId: 'conversation-1',
        huddleId: 'ended-huddle-1',
      } as never),
    ).rejects.toThrow('Huddle has ended')

    expect(huddleCreateMock).not.toHaveBeenCalled()
    expect(mocks.txFindFirst).not.toHaveBeenCalled()
  })

  it('blocks a removed participant from rejoining the active huddle', async () => {
    const startedAt = new Date('2026-06-15T12:00:00.000Z')
    huddleFindFirstMock.mockResolvedValue({
      id: 'huddle-1',
      conversationId: 'conversation-1',
      startedById: 'host-1',
      livekitRoom: 'room-1',
      status: 'ACTIVE',
      startedAt,
    })
    vi.mocked(prisma.huddleRecipient.findUnique).mockResolvedValue({
      id: 'recipient-1',
      huddleId: 'huddle-1',
      userId: 'user-1',
      status: 'REMOVED',
      createdAt: startedAt,
      updatedAt: startedAt,
    })

    await expect(
      joinOrStartHuddle({
        userId: 'user-1',
        role: 'OWNER',
        conversationId: 'conversation-1',
      }),
    ).rejects.toThrow('You were removed from this huddle')

    expect(mintAccessToken).not.toHaveBeenCalled()
    expect(markRecipientJoined).not.toHaveBeenCalled()
  })

  it('does not mark an invited user joined before LiveKit confirms the session', async () => {
    const startedAt = new Date('2026-06-15T12:00:00.000Z')
    huddleFindFirstMock.mockResolvedValue({
      id: 'huddle-1',
      conversationId: 'conversation-1',
      startedById: 'host-1',
      livekitRoom: 'room-1',
      status: 'ACTIVE',
      startedAt,
    })

    await joinOrStartHuddle({
      userId: 'user-1',
      role: 'OWNER',
      conversationId: 'conversation-1',
    })

    expect(mintAccessToken).toHaveBeenCalled()
    expect(markRecipientJoined).not.toHaveBeenCalled()
  })
})
