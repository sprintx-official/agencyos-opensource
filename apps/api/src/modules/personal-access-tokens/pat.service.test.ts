import { beforeEach, describe, expect, it, vi } from 'vitest'

const prismaMock = vi.hoisted(() => ({
  personalAccessToken: { create: vi.fn() },
}))

vi.mock('../../shared/lib/prisma', () => ({ prisma: prismaMock }))

import { createPat } from './pat.service'

beforeEach(() => {
  vi.clearAllMocks()
  prismaMock.personalAccessToken.create.mockImplementation(async ({ data }) => ({
    id: 'pat-1',
    name: data.name,
    prefix: data.prefix,
    scopes: data.scopes,
    lastUsedAt: null,
    expiresAt: null,
    createdAt: new Date(),
  }))
})

describe('createPat finance:read', () => {
  const params = {
    userId: 'user-1',
    name: 'Finance',
    scopes: ['bd:read', 'finance:read'] as const,
    expiresAt: null,
  }

  it('lets an OWNER mint a finance:read token', async () => {
    const result = await createPat({ ...params, scopes: [...params.scopes], role: 'OWNER' })
    expect(result.fullToken).toMatch(/^agos_pat_/)
    expect(result.token.scopes).toEqual(['bd:read', 'finance:read'])
  })

  it('refuses finance:read for non-owners', async () => {
    await expect(
      createPat({ ...params, scopes: [...params.scopes], role: 'BD' }),
    ).rejects.toMatchObject({
      status: 403,
    })
    expect(prismaMock.personalAccessToken.create).not.toHaveBeenCalled()
  })
})

describe('createPat computer:receive', () => {
  it('mints a token that only receives computer orders', async () => {
    const result = await createPat({
      userId: 'user-1',
      name: 'Mac',
      scopes: ['computer:receive'],
      expiresAt: null,
      role: 'BUILDER',
    })
    expect(result.token.scopes).toEqual(['computer:receive'])
  })

  it('refuses to mix it with data scopes', async () => {
    await expect(
      createPat({
        userId: 'user-1',
        name: 'Mac',
        scopes: ['bd:read', 'computer:receive'],
        expiresAt: null,
        role: 'OWNER',
      }),
    ).rejects.toMatchObject({ status: 400 })
    expect(prismaMock.personalAccessToken.create).not.toHaveBeenCalled()
  })
})
