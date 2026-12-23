import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '../../shared/lib/prisma'
import {
  getCallVideoBackgroundPreference,
  saveCallVideoBackgroundPreference,
} from './calls.preferences.service'

vi.mock('../../shared/lib/prisma', () => ({
  prisma: {
    userViewPreference: {
      findUnique: vi.fn(),
      upsert: vi.fn(),
    },
  },
}))

describe('call video background preferences', () => {
  beforeEach(() => vi.resetAllMocks())

  it('loads the authenticated user preference', async () => {
    vi.mocked(prisma.userViewPreference.findUnique).mockResolvedValue({
      config: { version: 1, mode: 'blur', blurRadius: 12 },
    } as never)

    await expect(getCallVideoBackgroundPreference('user-1')).resolves.toEqual({
      version: 1,
      mode: 'blur',
      blurRadius: 12,
    })
    expect(prisma.userViewPreference.findUnique).toHaveBeenCalledWith({
      where: { userId_viewKey: { userId: 'user-1', viewKey: 'calls.video-background' } },
      select: { config: true },
    })
  })

  it('treats invalid stored JSON as no preference', async () => {
    vi.mocked(prisma.userViewPreference.findUnique).mockResolvedValue({
      config: { version: 1, mode: 'image', imageId: 'unknown' },
    } as never)

    await expect(getCallVideoBackgroundPreference('user-1')).resolves.toBeNull()
  })

  it('upserts only the current user calls preference', async () => {
    const preference = { version: 1, mode: 'blur', blurRadius: 24 } as const
    vi.mocked(prisma.userViewPreference.upsert).mockResolvedValue({ config: preference } as never)

    await expect(saveCallVideoBackgroundPreference('user-1', preference)).resolves.toEqual(
      preference,
    )
    expect(prisma.userViewPreference.upsert).toHaveBeenCalledWith({
      where: { userId_viewKey: { userId: 'user-1', viewKey: 'calls.video-background' } },
      update: { config: preference },
      create: { userId: 'user-1', viewKey: 'calls.video-background', config: preference },
      select: { config: true },
    })
  })
})
