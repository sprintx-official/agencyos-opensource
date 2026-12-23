import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '../../shared/lib/prisma'
import { checkConversationAccess } from '../../shared/lib/conversation-access'
import { signAvatarUrl } from '../../shared/lib/avatar'
import { canChangeProjectPhoto } from '../projects/projects.avatar.service'
import {
  getConversationSettings,
  updateConversationSettings,
} from './conversation-settings.service'

vi.mock('../../shared/lib/prisma', () => ({
  prisma: {
    conversation: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
  },
}))

vi.mock('../../shared/lib/conversation-access', () => ({
  checkConversationAccess: vi.fn(),
}))

vi.mock('../../shared/lib/avatar', () => ({ signAvatarUrl: vi.fn() }))
vi.mock('../projects/projects.avatar.service', () => ({ canChangeProjectPhoto: vi.fn() }))

const CHANNEL = {
  id: 'channel-1',
  type: 'CHANNEL',
  projectId: null,
  createdById: 'creator-1',
  recordHuddlesByDefault: true,
  avatarUrl: 'avatars/team.png',
  project: null,
}

const PROJECT_CHAT = {
  id: 'project-chat-1',
  type: 'PROJECT_CHAT',
  projectId: 'project-1',
  createdById: null,
  recordHuddlesByDefault: false,
  avatarUrl: null,
  project: { avatarUrl: 'avatars/logo.png' },
}

const CHANNEL_PHOTO = {
  kind: 'channel',
  targetId: 'channel-1',
  avatarUrl: 'https://signed/avatars/team.png',
  canChange: true,
}

const projectPhoto = (canChange: boolean) => ({
  kind: 'project',
  targetId: 'project-1',
  avatarUrl: 'https://signed/avatars/logo.png',
  canChange,
})

describe('conversation settings', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(checkConversationAccess).mockResolvedValue({
      ok: true,
      conversation: {
        id: CHANNEL.id,
        type: 'CHANNEL',
        projectId: null,
        accountId: null,
        deletedAt: null,
      },
    })
    vi.mocked(prisma.conversation.findUnique).mockResolvedValue(CHANNEL as never)
    vi.mocked(prisma.conversation.update).mockResolvedValue({
      recordHuddlesByDefault: true,
    } as never)
    vi.mocked(signAvatarUrl).mockImplementation(async (key) =>
      key ? `https://signed/${key}` : null,
    )
    vi.mocked(canChangeProjectPhoto).mockResolvedValue(false)
  })

  it('lets an accessible channel member view the owner-managed setting', async () => {
    const result = await getConversationSettings('channel-1', 'member-1', 'BUILDER')

    expect(result).toEqual({ recordHuddlesByDefault: true, canManage: false, photo: CHANNEL_PHOTO })
  })

  it('marks the channel creator as able to manage settings', async () => {
    const result = await getConversationSettings('channel-1', 'creator-1', 'BUILDER')

    expect(result).toEqual({ recordHuddlesByDefault: true, canManage: true, photo: CHANNEL_PHOTO })
  })

  it.each(['OWNER', 'BD'])('lets an accessible %s manage project chat settings', async (role) => {
    vi.mocked(prisma.conversation.findUnique).mockResolvedValue(PROJECT_CHAT as never)
    vi.mocked(canChangeProjectPhoto).mockResolvedValue(true)

    const result = await getConversationSettings('project-chat-1', `${role}-1`, role)

    expect(result).toEqual({
      recordHuddlesByDefault: false,
      canManage: true,
      photo: projectPhoto(true),
    })
    expect(canChangeProjectPhoto).toHaveBeenCalledWith('project-1', `${role}-1`, role)
  })

  it('returns project chat settings read-only to an ordinary member', async () => {
    vi.mocked(prisma.conversation.findUnique).mockResolvedValue(PROJECT_CHAT as never)

    const result = await getConversationSettings('project-chat-1', 'builder-1', 'BUILDER')

    expect(result).toEqual({
      recordHuddlesByDefault: false,
      canManage: false,
      photo: projectPhoto(false),
    })
  })

  it('rejects settings reads without conversation access', async () => {
    vi.mocked(checkConversationAccess).mockResolvedValue({
      ok: false,
      conversation: null,
      reason: 'not-found',
    })

    await expect(getConversationSettings('missing-1', 'owner-1', 'OWNER')).rejects.toMatchObject({
      status: 404,
    })
    expect(prisma.conversation.findUnique).not.toHaveBeenCalled()
  })

  it.each(['DIRECT', 'IMPORTED'])('does not expose %s conversation settings', async (type) => {
    vi.mocked(prisma.conversation.findUnique).mockResolvedValue({
      ...PROJECT_CHAT,
      type,
      projectId: null,
    } as never)

    await expect(
      getConversationSettings('conversation-1', 'owner-1', 'OWNER'),
    ).rejects.toMatchObject({ status: 404 })
  })

  it('updates the recording default for an authorized manager', async () => {
    vi.mocked(prisma.conversation.update).mockResolvedValue({
      recordHuddlesByDefault: false,
    } as never)

    const result = await updateConversationSettings('channel-1', 'creator-1', 'BUILDER', {
      recordHuddlesByDefault: false,
    })

    expect(result).toEqual({ recordHuddlesByDefault: false, canManage: true, photo: CHANNEL_PHOTO })
    expect(prisma.conversation.update).toHaveBeenCalledWith({
      where: { id: 'channel-1' },
      data: { recordHuddlesByDefault: false },
      select: { recordHuddlesByDefault: true },
    })
  })

  it('rejects updates from an accessible non-manager', async () => {
    await expect(
      updateConversationSettings('channel-1', 'member-1', 'BUILDER', {
        recordHuddlesByDefault: false,
      }),
    ).rejects.toMatchObject({ status: 403 })
    expect(prisma.conversation.update).not.toHaveBeenCalled()
  })
})
