import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '../../shared/lib/prisma'
import { uploadFile } from '../../shared/lib/storage'
import { signAvatarUrl } from '../../shared/lib/avatar'
import { deleteStoredAvatar, notifyConversationChanged } from '../../shared/lib/avatar-upload'
import { findProjectForUpdate } from './projects.service'
import {
  canChangeProjectPhoto,
  removeProjectAvatar,
  replaceProjectAvatar,
  withPhotoAccess,
} from './projects.avatar.service'

vi.mock('../../shared/lib/prisma', () => ({
  prisma: {
    project: { update: vi.fn() },
    conversation: { findFirst: vi.fn() },
  },
}))
vi.mock('../../shared/lib/storage', () => ({ uploadFile: vi.fn() }))
vi.mock('../../shared/lib/avatar', () => ({ signAvatarUrl: vi.fn() }))
vi.mock('./projects.service', () => ({ findProjectForUpdate: vi.fn() }))
vi.mock('../../shared/lib/avatar-upload', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../shared/lib/avatar-upload')>()),
  deleteStoredAvatar: vi.fn(),
  notifyConversationChanged: vi.fn(),
}))

const OWNER = { userId: 'owner-1', role: 'OWNER' }
const BUILDER = { userId: 'builder-1', role: 'BUILDER' }
const PROJECT_CHAT = {
  id: 'chat-1',
  type: 'PROJECT_CHAT',
  projectId: 'project-1',
  accountId: 'account-1',
  deletedAt: null,
}
const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0])
const file = (buffer: Buffer) =>
  ({ buffer, originalname: 'logo.png', mimetype: 'image/png' }) as Express.Multer.File

describe('project photos', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(findProjectForUpdate).mockResolvedValue({
      id: 'project-1',
      avatarUrl: 'avatars/old.png',
    } as never)
    vi.mocked(uploadFile).mockResolvedValue({ storageKey: 'avatars/new.png' } as never)
    vi.mocked(prisma.project.update).mockImplementation((async (args: {
      data: { avatarUrl: string | null }
    }) => ({
      id: 'project-1',
      avatarUrl: args.data.avatarUrl,
    })) as never)
    vi.mocked(prisma.conversation.findFirst).mockResolvedValue(PROJECT_CHAT as never)
    vi.mocked(signAvatarUrl).mockImplementation(async (key) =>
      key ? `https://signed/${key}` : null,
    )
  })

  it('stores a new photo, removes the old one and tells the project chat', async () => {
    const result = await replaceProjectAvatar(OWNER, 'project-1', file(png))

    expect(uploadFile).toHaveBeenCalledWith(png, 'logo.png', 'image/png', 'avatars')
    expect(prisma.project.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'project-1' },
        data: { avatarUrl: 'avatars/new.png' },
      }),
    )
    expect(deleteStoredAvatar).toHaveBeenCalledWith('avatars/old.png')
    expect(notifyConversationChanged).toHaveBeenCalledWith(PROJECT_CHAT)
    expect(result).toEqual({ id: 'project-1', avatarUrl: 'https://signed/avatars/new.png' })
  })

  it('rejects content that is not a real image without storing it', async () => {
    const gif = Buffer.from('GIF89a\0\0\0\0\0\0', 'ascii')

    await expect(replaceProjectAvatar(OWNER, 'project-1', file(gif))).rejects.toMatchObject({
      status: 400,
    })
    expect(uploadFile).not.toHaveBeenCalled()
    expect(prisma.project.update).not.toHaveBeenCalled()
  })

  it('returns not found when the project is outside the actor reach', async () => {
    vi.mocked(findProjectForUpdate).mockResolvedValue(null)

    await expect(
      replaceProjectAvatar({ userId: 'bd-2', role: 'BD' }, 'project-1', file(png)),
    ).rejects.toMatchObject({ status: 404 })
    await expect(canChangeProjectPhoto('project-1', 'bd-2', 'BD')).resolves.toBe(false)
    expect(uploadFile).not.toHaveBeenCalled()
  })

  it('does not let builders change a project photo', async () => {
    await expect(canChangeProjectPhoto('project-1', BUILDER.userId, BUILDER.role)).resolves.toBe(
      false,
    )
    await expect(replaceProjectAvatar(BUILDER, 'project-1', file(png))).rejects.toMatchObject({
      status: 403,
    })
    expect(uploadFile).not.toHaveBeenCalled()
  })

  it('lets an owner change the photo of a reachable project', async () => {
    await expect(canChangeProjectPhoto('project-1', OWNER.userId, OWNER.role)).resolves.toBe(true)
  })

  it('removes a photo that was never set without touching storage', async () => {
    vi.mocked(findProjectForUpdate).mockResolvedValue({ id: 'project-1', avatarUrl: null } as never)

    const result = await removeProjectAvatar(OWNER, 'project-1')

    expect(prisma.project.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { avatarUrl: null } }),
    )
    expect(deleteStoredAvatar).toHaveBeenCalledWith(null)
    expect(result).toEqual({ id: 'project-1', avatarUrl: null })
  })

  it('tells the project page whether the viewer can change the photo', async () => {
    await expect(withPhotoAccess({ id: 'project-1' }, OWNER.userId, OWNER.role)).resolves.toEqual({
      id: 'project-1',
      canChangePhoto: true,
    })
    vi.mocked(findProjectForUpdate).mockResolvedValue(null)
    await expect(withPhotoAccess({ id: 'project-1' }, 'bd-2', 'BD')).resolves.toEqual({
      id: 'project-1',
      canChangePhoto: false,
    })
  })
})
