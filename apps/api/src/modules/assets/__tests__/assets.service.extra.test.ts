import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma, prismaHard } from '../../../shared/lib/prisma'
import {
  assignAsset,
  attachAssetImages,
  createAsset,
  deleteAssetImage,
  getAsset,
  getAssetsByUser,
  listAssets,
  returnAsset,
  setServiceState,
  updateAsset,
} from '../assets.service'

const RUN = `${Date.now()}-${randomUUID()}`
let hrActor: string
let holderUser: string
let otherUser: string
let clientUser: string
let inactiveUser: string

async function mkUser(
  tag: string,
  role: 'OWNER' | 'BD' | 'BUILDER' | 'HR' | 'CLIENT',
  status: 'ACTIVE' | 'INACTIVE' = 'ACTIVE',
): Promise<string> {
  const u = await prisma.user.create({
    data: {
      email: `asset-extra-${tag}-${RUN}@test.local`,
      firstName: tag,
      lastName: 'Tester',
      role,
      status,
      passwordHash: 'x',
    },
  })
  return u.id
}

async function wipeAssets() {
  const assets = await prismaHard.asset.findMany({
    where: { createdById: hrActor },
    select: { id: true },
  })
  const ids = assets.map((a) => a.id)
  if (ids.length === 0) return
  await prismaHard.assetImage.deleteMany({ where: { assetId: { in: ids } } })
  await prismaHard.assetAssignment.deleteMany({ where: { assetId: { in: ids } } })
  await prismaHard.asset.deleteMany({ where: { id: { in: ids } } })
}

async function mkAsset(name: string, serial?: string): Promise<string> {
  const a = await createAsset(hrActor, { name, type: 'LAPTOP', serial })
  return a.id
}

beforeAll(async () => {
  hrActor = await mkUser('hr', 'HR')
  holderUser = await mkUser('holder', 'BUILDER')
  otherUser = await mkUser('other', 'BUILDER')
  clientUser = await mkUser('client', 'CLIENT')
  inactiveUser = await mkUser('inactive', 'BUILDER', 'INACTIVE')
})

afterAll(async () => {
  await wipeAssets()
  const userIds = [hrActor, holderUser, otherUser, clientUser, inactiveUser].filter(Boolean)
  await prismaHard.user.deleteMany({
    where: { id: { in: userIds } },
  })
  await prisma.$disconnect()
})

beforeEach(async () => {
  await wipeAssets()
})

describe('asset image batching', () => {
  it('attaches multiple images and returns stable created ids', async () => {
    const id = await mkAsset(`Img ${RUN}`)

    const created = await attachAssetImages(id, [
      {
        fileName: 'one.png',
        fileSize: 100,
        mimeType: 'image/png',
        storageKey: `assets/${RUN}/one.png`,
      },
      {
        fileName: 'two.png',
        fileSize: 120,
        mimeType: 'image/png',
        storageKey: `assets/${RUN}/two.png`,
      },
    ])

    expect(created).toHaveLength(2)
    expect(created[0].id).not.toBe(created[1].id)

    const asset = await getAsset(id)
    expect(asset.images.map((image) => image.fileName)).toEqual(['one.png', 'two.png'])
  })
})

describe('updateAsset', () => {
  it('updates fields and 404s on missing', async () => {
    const id = await mkAsset(`Upd ${RUN}`)
    const after = await updateAsset(id, {
      name: `Renamed ${RUN}`,
      notes: 'hi',
      specifications: 'M3 Pro / 18GB',
    })
    expect(after.name).toBe(`Renamed ${RUN}`)
    expect(after.notes).toBe('hi')
    expect(after.specifications).toBe('M3 Pro / 18GB')
    await expect(
      updateAsset('00000000-0000-0000-0000-000000000000', { name: 'x' }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' })
  })
})

describe('security: no service path writes the User table', () => {
  it('never calls prisma.user.create/update/upsert and leaves user rows untouched', async () => {
    const before = await prismaHard.user.findMany({
      where: { id: { in: [holderUser, otherUser, clientUser] } },
      orderBy: { id: 'asc' },
    })

    const createSpy = vi.spyOn(prisma.user, 'create')
    const updateSpy = vi.spyOn(prisma.user, 'update')
    const upsertSpy = vi.spyOn(prisma.user, 'upsert')

    const id = await mkAsset(`Sec ${RUN}`)
    await assignAsset(hrActor, id, { userId: holderUser })
    await updateAsset(id, { notes: 'touch' })
    await setServiceState(hrActor, id, 'IN_REPAIR')
    await setServiceState(hrActor, id, 'NONE')
    await returnAsset(hrActor, id, { condition: 'GOOD' })
    await listAssets({})
    await getAssetsByUser(holderUser)
    await attachAssetImages(id, [
      {
        fileName: 'sec.jpg',
        mimeType: 'image/jpeg',
        fileSize: 100,
        storageKey: `assets/${RUN}/sec.jpg`,
      },
    ])
    const withImage = await getAsset(id)
    await deleteAssetImage(id, withImage.images[0]!.id)

    expect(createSpy).not.toHaveBeenCalled()
    expect(updateSpy).not.toHaveBeenCalled()
    expect(upsertSpy).not.toHaveBeenCalled()
    createSpy.mockRestore()
    updateSpy.mockRestore()
    upsertSpy.mockRestore()

    const after = await prismaHard.user.findMany({
      where: { id: { in: [holderUser, otherUser, clientUser] } },
      orderBy: { id: 'asc' },
    })
    expect(after).toEqual(before)
  })
})
