import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '../../shared/lib/prisma'
import { uploadFile } from '../../shared/lib/storage'
import { signAvatarUrl } from '../../shared/lib/avatar'
import { deleteStoredAvatar, notifyConversationChanged } from '../../shared/lib/avatar-upload'
import { removeChannelAvatar, replaceChannelAvatar } from './channels.avatar.service'

vi.mock('../../shared/lib/prisma', () => ({
  prisma: { conversation: { findFirst: vi.fn(), update: vi.fn() }, $executeRaw: vi.fn() },
}))
vi.mock('../../shared/lib/storage', () => ({ uploadFile: vi.fn() }))
vi.mock('../../shared/lib/avatar', () => ({ signAvatarUrl: vi.fn() }))
vi.mock('../../shared/lib/avatar-upload', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../shared/lib/avatar-upload')>()),
  deleteStoredAvatar: vi.fn(),
  notifyConversationChanged: vi.fn(),
}))

const CHANNEL = {
  id: 'channel-1',
  type: 'CHANNEL',
  projectId: null,
  accountId: null,
  deletedAt: null,
  avatarUrl: 'avatars/old.png',
}
const webp = Buffer.from('RIFF\0\0\0\0WEBPVP8 ', 'ascii')
const file = (buffer: Buffer) =>
  ({ buffer, originalname: 'team.webp', mimetype: 'image/webp' }) as Express.Multer.File

describe('channel photos', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(prisma.conversation.findFirst).mockResolvedValue(CHANNEL as never)
    vi.mocked(uploadFile).mockResolvedValue({ storageKey: 'avatars/new.webp' } as never)
    vi.mocked(prisma.$executeRaw).mockResolvedValue(1 as never)
    vi.mocked(signAvatarUrl).mockImplementation(async (key) =>
      key ? `https://signed/${key}` : null,
    )
  })

  it('stores a channel photo without moving the channel in the chat list', async () => {
    const result = await replaceChannelAvatar('channel-1', file(webp))

    expect(prisma.conversation.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'channel-1', type: 'CHANNEL', deletedAt: null } }),
    )
    expect(prisma.conversation.update).not.toHaveBeenCalled()
    expect(vi.mocked(prisma.$executeRaw).mock.calls[0]!.slice(1)).toEqual([
      'avatars/new.webp',
      'channel-1',
    ])
    expect(deleteStoredAvatar).toHaveBeenCalledWith('avatars/old.png')
    expect(notifyConversationChanged).toHaveBeenCalledWith({
      id: 'channel-1',
      type: 'CHANNEL',
      projectId: null,
      accountId: null,
      deletedAt: null,
    })
    expect(result).toEqual({ id: 'channel-1', avatarUrl: 'https://signed/avatars/new.webp' })
  })

  it('returns not found for a missing or non-channel conversation', async () => {
    vi.mocked(prisma.conversation.findFirst).mockResolvedValue(null)

    await expect(replaceChannelAvatar('dm-1', file(webp))).rejects.toMatchObject({ status: 404 })
    expect(uploadFile).not.toHaveBeenCalled()
  })

  it('rejects content that is not a real image', async () => {
    const pdf = Buffer.from('%PDF-1.7\0\0\0\0', 'ascii')

    await expect(replaceChannelAvatar('channel-1', file(pdf))).rejects.toMatchObject({
      status: 400,
    })
    expect(uploadFile).not.toHaveBeenCalled()
  })

  it('removes the photo and keeps the channel in place', async () => {
    const result = await removeChannelAvatar('channel-1')

    expect(prisma.conversation.update).not.toHaveBeenCalled()
    expect(vi.mocked(prisma.$executeRaw).mock.calls[0]!.slice(1)).toEqual([null, 'channel-1'])
    expect(deleteStoredAvatar).toHaveBeenCalledWith('avatars/old.png')
    expect(result).toEqual({ id: 'channel-1', avatarUrl: null })
  })
})
