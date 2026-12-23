import { randomUUID } from 'node:crypto'
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import { prisma, prismaHard } from '../../../shared/lib/prisma'
import {
  attachAssetImages,
  assignAsset,
  createAsset,
  deleteAsset,
  deleteAssetImage,
  getAsset,
  getAssetsByUser,
  listAssets,
  returnAsset,
  setServiceState,
  AssetsError,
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
      email: `asset-${tag}-${RUN}@test.local`,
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

describe('createAsset / getAsset', () => {
  it('creates an AVAILABLE asset with no assignments', async () => {
    const a = await createAsset(hrActor, {
      name: `Laptop ${RUN}`,
      type: 'FURNITURE',
      specifications: '16GB RAM',
    })
    expect(a.status).toBe('AVAILABLE')
    expect(a.serviceState).toBe('NONE')
    expect(a.currentAssigneeId).toBeNull()
    expect(a.assignments).toHaveLength(0)
    expect(a.createdById).toBe(hrActor)
    expect(a.type).toBe('FURNITURE')
    expect(a.specifications).toBe('16GB RAM')
    expect(a.images).toEqual([])
  })

  it('creates an asset with a custom type', async () => {
    const a = await createAsset(hrActor, { name: `Chair ${RUN}`, type: 'Furniture' })
    expect(a.type).toBe('Furniture')
  })

  it('404s on a missing asset', async () => {
    await expect(getAsset('00000000-0000-0000-0000-000000000000')).rejects.toMatchObject({
      code: 'NOT_FOUND',
    })
  })

  it('maps a duplicate serial to CONFLICT mentioning the serial (P2002)', async () => {
    const serial = `SN-${RUN}`
    await mkAsset(`SerialA ${RUN}`, serial)
    await expect(mkAsset(`SerialB ${RUN}`, serial)).rejects.toMatchObject({
      code: 'CONFLICT',
      message: expect.stringContaining('serial'),
    })
  })
})

describe('assign / return', () => {
  it('assign inserts an active row and computes ASSIGNED', async () => {
    const id = await mkAsset(`Asg ${RUN}`)
    const after = await assignAsset(hrActor, id, { userId: holderUser, note: 'desk 4' })
    expect(after.status).toBe('ASSIGNED')
    expect(after.currentAssigneeId).toBe(holderUser)
    expect(after.assignments).toHaveLength(1)
    expect(after.assignments[0].returnedAt).toBeNull()
    expect(after.assignments[0].assignedById).toBe(hrActor)
    expect(after.assignments[0].assignNote).toBe('desk 4')
  })

  it('rejects assigning an already-assigned asset (CONFLICT)', async () => {
    const id = await mkAsset(`Asg2 ${RUN}`)
    await assignAsset(hrActor, id, { userId: holderUser })
    await expect(assignAsset(hrActor, id, { userId: otherUser })).rejects.toMatchObject({
      code: 'CONFLICT',
    })
  })

  it('rejects assigning a CLIENT', async () => {
    const id = await mkAsset(`Asg3 ${RUN}`)
    await expect(assignAsset(hrActor, id, { userId: clientUser })).rejects.toBeInstanceOf(
      AssetsError,
    )
  })

  it('return closes the open row and recomputes AVAILABLE', async () => {
    const id = await mkAsset(`Ret ${RUN}`)
    await assignAsset(hrActor, id, { userId: holderUser })
    const after = await returnAsset(hrActor, id, { condition: 'FAIR', note: 'scuffed' })
    expect(after.status).toBe('AVAILABLE')
    expect(after.currentAssigneeId).toBeNull()
    expect(after.condition).toBe('FAIR')
    const closed = after.assignments[0]
    expect(closed.returnedAt).not.toBeNull()
    expect(closed.returnedById).toBe(hrActor)
    expect(closed.returnCondition).toBe('FAIR')
    expect(closed.returnNote).toBe('scuffed')
  })

  it('rejects return when there is no active assignment', async () => {
    const id = await mkAsset(`Ret2 ${RUN}`)
    await expect(returnAsset(hrActor, id, {})).rejects.toMatchObject({ code: 'CONFLICT' })
  })

  it('allows re-assign after return (one episode = one row)', async () => {
    const id = await mkAsset(`ReAsg ${RUN}`)
    await assignAsset(hrActor, id, { userId: holderUser })
    await returnAsset(hrActor, id, {})
    const after = await assignAsset(hrActor, id, { userId: otherUser })
    expect(after.status).toBe('ASSIGNED')
    expect(after.currentAssigneeId).toBe(otherUser)
    expect(after.assignments).toHaveLength(2)
  })
})

describe('setServiceState', () => {
  it('IN_REPAIR keeps the active assignment but reports IN_REPAIR', async () => {
    const id = await mkAsset(`Rep ${RUN}`)
    await assignAsset(hrActor, id, { userId: holderUser })
    const after = await setServiceState(hrActor, id, 'IN_REPAIR')
    expect(after.status).toBe('IN_REPAIR')
    expect(after.currentAssigneeId).toBe(holderUser)
    expect(after.assignments.filter((a) => a.returnedAt === null)).toHaveLength(1)
  })

  it('RETIRED auto-closes the active assignment', async () => {
    const id = await mkAsset(`Retire ${RUN}`)
    await assignAsset(hrActor, id, { userId: holderUser })
    const after = await setServiceState(hrActor, id, 'RETIRED')
    expect(after.status).toBe('RETIRED')
    expect(after.currentAssigneeId).toBeNull()
    expect(after.assignments.filter((a) => a.returnedAt === null)).toHaveLength(0)
    expect(after.assignments[0].returnedById).toBe(hrActor)
  })

  it('NONE clears repair and recomputes', async () => {
    const id = await mkAsset(`Clear ${RUN}`)
    await setServiceState(hrActor, id, 'IN_REPAIR')
    const after = await setServiceState(hrActor, id, 'NONE')
    expect(after.status).toBe('AVAILABLE')
  })
})

describe('asset images', () => {
  it('attaches images to an asset and returns them in detail order', async () => {
    const id = await mkAsset(`Imgs ${RUN}`)
    await attachAssetImages(id, [
      {
        fileName: 'front.jpg',
        mimeType: 'image/jpeg',
        fileSize: 1234,
        storageKey: 'assets/test-front.jpg',
        storageUrl: 'assets/test-front.jpg',
      },
      {
        fileName: 'back.png',
        mimeType: 'image/png',
        fileSize: 5678,
        storageKey: 'assets/test-back.png',
        storageUrl: 'assets/test-back.png',
      },
    ])
    const after = await getAsset(id)
    expect(after.images).toHaveLength(2)
    expect(after.images.map((image) => image.fileName)).toEqual(['front.jpg', 'back.png'])
  }, 15_000)

  it('removes an image from an asset gallery', async () => {
    const id = await mkAsset(`ImgsDel ${RUN}`)
    await attachAssetImages(id, [
      {
        fileName: 'remove-me.jpg',
        mimeType: 'image/jpeg',
        fileSize: 1234,
        storageKey: 'assets/remove-me.jpg',
        storageUrl: 'assets/remove-me.jpg',
      },
    ])
    const afterAttach = await getAsset(id)
    const imageId = afterAttach.images[0]?.id
    expect(imageId).toBeTruthy()

    const removed = await deleteAssetImage(id, imageId!)
    expect(removed.imageId).toBe(imageId)

    const afterDelete = await getAsset(id)
    expect(afterDelete.images).toEqual([])
  }, 15_000)

  it('rejects attaching an image to a missing asset', async () => {
    await expect(
      attachAssetImages('00000000-0000-0000-0000-000000000000', [
        {
          fileName: 'missing.jpg',
          mimeType: 'image/jpeg',
          fileSize: 10,
          storageKey: 'assets/missing.jpg',
        },
      ]),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' })
  })

  it('rejects deleting an image that is not on the asset', async () => {
    const id = await mkAsset(`ImgsMissing ${RUN}`)
    await expect(
      deleteAssetImage(id, '00000000-0000-0000-0000-000000000000'),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' })
  })
})

describe('deleteAsset', () => {
  it('soft-deletes an available asset', async () => {
    const id = await mkAsset(`Del ${RUN}`)
    await deleteAsset(id)
    await expect(getAsset(id)).rejects.toMatchObject({ code: 'NOT_FOUND' })
    const row = await prismaHard.asset.findUnique({ where: { id } })
    expect(row?.deletedAt).not.toBeNull()
  })

  it('blocks delete while an assignment is active (CONFLICT)', async () => {
    const id = await mkAsset(`DelBlk ${RUN}`)
    await assignAsset(hrActor, id, { userId: holderUser })
    await expect(deleteAsset(id)).rejects.toMatchObject({ code: 'CONFLICT' })
  })
})

describe('listAssets / getAssetsByUser', () => {
  it('hides retired by default and reveals with retired=true', async () => {
    const visible = await mkAsset(`ListVis ${RUN}`)
    const retired = await mkAsset(`ListRet ${RUN}`)
    await setServiceState(hrActor, retired, 'RETIRED')
    const def = await listAssets({})
    expect(def.find((a) => a.id === retired)).toBeUndefined()
    expect(def.find((a) => a.id === visible)).toBeDefined()
    const all = await listAssets({ retired: true })
    expect(all.find((a) => a.id === retired)).toBeDefined()
    expect(all.find((a) => a.id === visible)).toBeUndefined()
  })

  it('filters by computed status and by assignee', async () => {
    const assigned = await mkAsset(`ListAsg ${RUN}`)
    const available = await mkAsset(`ListAvail ${RUN}`)
    await assignAsset(hrActor, assigned, { userId: holderUser })

    const onlyAssigned = await listAssets({ status: 'ASSIGNED' })
    expect(onlyAssigned.every((a) => a.status === 'ASSIGNED')).toBe(true)
    expect(onlyAssigned.find((a) => a.id === assigned)).toBeDefined()
    expect(onlyAssigned.find((a) => a.id === available)).toBeUndefined()

    const onlyAvailable = await listAssets({ status: 'AVAILABLE' })
    expect(onlyAvailable.every((a) => a.status === 'AVAILABLE')).toBe(true)
    expect(onlyAvailable.find((a) => a.id === available)).toBeDefined()
    expect(onlyAvailable.find((a) => a.id === assigned)).toBeUndefined()

    const byUser = await listAssets({ assigneeId: holderUser })
    expect(byUser.find((a) => a.id === assigned)).toBeDefined()
    expect(byUser.find((a) => a.id === available)).toBeUndefined()
  })

  it('filters by IN_REPAIR computed status', async () => {
    const repair = await mkAsset(`ListRepair ${RUN}`)
    const plain = await mkAsset(`ListPlain ${RUN}`)
    await setServiceState(hrActor, repair, 'IN_REPAIR')
    const inRepair = await listAssets({ status: 'IN_REPAIR' })
    expect(inRepair.find((a) => a.id === repair)).toBeDefined()
    expect(inRepair.find((a) => a.id === plain)).toBeUndefined()
  })

  it('getAssetsByUser returns only the users active-held assets', async () => {
    const held = await mkAsset(`Held ${RUN}`)
    const returned = await mkAsset(`Returned ${RUN}`)
    await assignAsset(hrActor, held, { userId: holderUser })
    await assignAsset(hrActor, returned, { userId: holderUser })
    await returnAsset(hrActor, returned, {})
    const list = await getAssetsByUser(holderUser)
    expect(list.find((a) => a.id === held)).toBeDefined()
    expect(list.find((a) => a.id === returned)).toBeUndefined()
  })
})
