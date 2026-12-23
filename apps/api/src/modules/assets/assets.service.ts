import { Prisma } from '@prisma/client'
import type {
  AssetCondition,
  AssetDTO,
  AssetDetailDTO,
  AssetServiceState,
  AssetStatus,
  AssetType,
} from '@agencyos/types'
import { prisma } from '../../shared/lib/prisma'
import { ChecklistError, assertAssignableUser, parseDateOnly } from '../_shared/checklist'
import { isUniqueViolation } from '../_shared/prisma-errors'
import {
  assetDetailInclude,
  assetListInclude,
  computeStatus,
  toAssetDTO,
  toAssetDetailDTO,
} from './assets.dto'

export { ChecklistError as AssetsError, computeStatus }

// meta.target is unreliable for hand-added indexes, so the call site picks the message
const DUPLICATE_SERIAL_MESSAGE = 'An asset with this serial number already exists'
const ACTIVE_ASSIGNMENT_MESSAGE = 'This asset already has an active assignment'

async function loadActiveAssignment(assetId: string) {
  return prisma.assetAssignment.findFirst({ where: { assetId, returnedAt: null } })
}

export function assertAvailableForAssign(
  serviceState: AssetServiceState,
  hasActiveAssignment: boolean,
): void {
  const status: AssetStatus = computeStatus(serviceState, hasActiveAssignment)
  if (status !== 'AVAILABLE') {
    throw new ChecklistError('CONFLICT', `Asset is not available to assign (status: ${status})`)
  }
}

interface CreateAssetInput {
  name: string
  type: AssetType
  serial?: string
  purchaseDate?: string
  condition?: AssetCondition
  specifications?: string
  notes?: string
}

export async function createAsset(
  createdById: string,
  input: CreateAssetInput,
): Promise<AssetDetailDTO> {
  try {
    const created = await prisma.asset.create({
      data: {
        name: input.name,
        type: input.type,
        serial: input.serial ?? null,
        purchaseDate: input.purchaseDate ? parseDateOnly(input.purchaseDate) : null,
        condition: input.condition ?? undefined,
        specifications: input.specifications ?? null,
        notes: input.notes ?? null,
        createdById,
      },
      include: assetDetailInclude,
    })
    return toAssetDetailDTO(created)
  } catch (e) {
    if (isUniqueViolation(e)) throw new ChecklistError('CONFLICT', DUPLICATE_SERIAL_MESSAGE)
    throw e
  }
}

interface UpdateAssetInput {
  name?: string
  type?: AssetType
  serial?: string | null
  purchaseDate?: string | null
  condition?: AssetCondition
  specifications?: string | null
  notes?: string | null
}

export async function updateAsset(id: string, input: UpdateAssetInput): Promise<AssetDetailDTO> {
  const existing = await prisma.asset.findUnique({ where: { id }, select: { id: true } })
  if (!existing) throw new ChecklistError('NOT_FOUND', 'Asset not found')

  const data: Prisma.AssetUpdateInput = {}
  if (input.name !== undefined) data.name = input.name
  if (input.type !== undefined) data.type = input.type
  if (input.serial !== undefined) data.serial = input.serial
  if (input.purchaseDate !== undefined) {
    data.purchaseDate = input.purchaseDate ? parseDateOnly(input.purchaseDate) : null
  }
  if (input.condition !== undefined) data.condition = input.condition
  if (input.specifications !== undefined) data.specifications = input.specifications
  if (input.notes !== undefined) data.notes = input.notes

  try {
    await prisma.asset.update({ where: { id }, data })
  } catch (e) {
    if (isUniqueViolation(e)) throw new ChecklistError('CONFLICT', DUPLICATE_SERIAL_MESSAGE)
    throw e
  }
  return getAsset(id)
}

interface AssignAssetInput {
  userId: string
  note?: string
}

export async function assignAsset(
  actorId: string,
  assetId: string,
  input: AssignAssetInput,
): Promise<AssetDetailDTO> {
  const asset = await prisma.asset.findUnique({
    where: { id: assetId },
    select: { id: true, serviceState: true },
  })
  if (!asset) throw new ChecklistError('NOT_FOUND', 'Asset not found')

  await assertAssignableUser(input.userId)

  const active = await loadActiveAssignment(assetId)
  assertAvailableForAssign(asset.serviceState as AssetServiceState, active !== null)

  try {
    await prisma.assetAssignment.create({
      data: {
        assetId,
        userId: input.userId,
        assignedById: actorId,
        assignNote: input.note ?? null,
      },
    })
  } catch (e) {
    if (isUniqueViolation(e)) throw new ChecklistError('CONFLICT', ACTIVE_ASSIGNMENT_MESSAGE)
    throw e
  }
  return getAsset(assetId)
}

interface ReturnAssetInput {
  condition?: AssetCondition
  note?: string
}

export async function returnAsset(
  actorId: string,
  assetId: string,
  input: ReturnAssetInput,
): Promise<AssetDetailDTO> {
  const asset = await prisma.asset.findUnique({ where: { id: assetId }, select: { id: true } })
  if (!asset) throw new ChecklistError('NOT_FOUND', 'Asset not found')

  const active = await loadActiveAssignment(assetId)
  if (!active) throw new ChecklistError('CONFLICT', 'Asset has no active assignment to return')

  await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    await tx.assetAssignment.update({
      where: { id: active.id },
      data: {
        returnedAt: new Date(),
        returnedById: actorId,
        returnNote: input.note ?? null,
        returnCondition: input.condition ?? null,
      },
    })
    if (input.condition) {
      await tx.asset.update({ where: { id: assetId }, data: { condition: input.condition } })
    }
  })
  return getAsset(assetId)
}

export async function setServiceState(
  actorId: string,
  assetId: string,
  state: AssetServiceState,
): Promise<AssetDetailDTO> {
  const asset = await prisma.asset.findUnique({ where: { id: assetId }, select: { id: true } })
  if (!asset) throw new ChecklistError('NOT_FOUND', 'Asset not found')

  await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    // retiring closes any open assignment; IN_REPAIR keeps it
    if (state === 'RETIRED') {
      const active = await tx.assetAssignment.findFirst({
        where: { assetId, returnedAt: null },
      })
      if (active) {
        await tx.assetAssignment.update({
          where: { id: active.id },
          data: { returnedAt: new Date(), returnedById: actorId },
        })
      }
    }
    await tx.asset.update({ where: { id: assetId }, data: { serviceState: state } })
  })
  return getAsset(assetId)
}

export async function deleteAsset(id: string): Promise<{ id: string }> {
  const asset = await prisma.asset.findUnique({ where: { id }, select: { id: true } })
  if (!asset) throw new ChecklistError('NOT_FOUND', 'Asset not found')

  const active = await loadActiveAssignment(id)
  if (active)
    throw new ChecklistError('CONFLICT', 'Cannot delete an asset with an active assignment')

  await prisma.asset.delete({ where: { id } })
  return { id }
}

interface AttachAssetImageInput {
  fileName: string
  fileSize: number
  mimeType: string
  storageKey: string
  storageUrl?: string | null
}

export async function attachAssetImages(
  assetId: string,
  inputs: AttachAssetImageInput[],
): Promise<Array<{ id: string }>> {
  const asset = await prisma.asset.findUnique({ where: { id: assetId }, select: { id: true } })
  if (!asset) throw new ChecklistError('NOT_FOUND', 'Asset not found')
  if (inputs.length === 0) return []

  return prisma.$transaction((tx: Prisma.TransactionClient) =>
    Promise.all(
      inputs.map((input) =>
        tx.assetImage.create({
          data: {
            assetId,
            fileName: input.fileName,
            fileSize: input.fileSize,
            mimeType: input.mimeType,
            storageKey: input.storageKey,
            storageUrl: input.storageUrl ?? null,
          },
          select: { id: true },
        }),
      ),
    ),
  )
}

export async function deleteAssetImage(
  assetId: string,
  imageId: string,
): Promise<{ imageId: string; storageKey: string | null }> {
  const image = await prisma.assetImage.findFirst({
    where: { id: imageId, assetId },
    select: { id: true, storageKey: true },
  })
  if (!image) throw new ChecklistError('NOT_FOUND', 'Asset image not found')

  await prisma.assetImage.delete({ where: { id: imageId } })
  return { imageId: image.id, storageKey: image.storageKey }
}

interface ListAssetsFilter {
  retired?: boolean
  status?: AssetStatus
  type?: AssetType
  assigneeId?: string
  q?: string
}

export async function listAssets(filter: ListAssetsFilter): Promise<AssetDTO[]> {
  const where: Prisma.AssetWhereInput = {}
  where.serviceState = filter.retired ? 'RETIRED' : { not: 'RETIRED' }
  if (filter.type) where.type = filter.type
  if (filter.q) {
    where.OR = [
      { name: { contains: filter.q, mode: 'insensitive' } },
      { serial: { contains: filter.q, mode: 'insensitive' } },
    ]
  }

  const activeWhere: Prisma.AssetAssignmentWhereInput = { returnedAt: null }
  if (filter.assigneeId) activeWhere.userId = filter.assigneeId
  let needActive = !!filter.assigneeId
  let needNoActive = false

  if (filter.status === 'RETIRED') where.serviceState = 'RETIRED'
  else if (filter.status === 'IN_REPAIR') where.serviceState = 'IN_REPAIR'
  else if (filter.status === 'ASSIGNED') {
    where.serviceState = 'NONE'
    needActive = true
  } else if (filter.status === 'AVAILABLE') {
    where.serviceState = 'NONE'
    needNoActive = true
  }

  // AVAILABLE means "no active assignment", which contradicts an assignee filter.
  if (needActive && needNoActive) return []
  if (needActive) where.assignments = { some: activeWhere }
  else if (needNoActive) where.assignments = { none: { returnedAt: null } }

  const rows = await prisma.asset.findMany({
    where,
    include: assetListInclude,
    orderBy: { createdAt: 'desc' },
  })
  return Promise.all(rows.map(toAssetDTO))
}

export async function getAsset(id: string): Promise<AssetDetailDTO> {
  const asset = await prisma.asset.findUnique({ where: { id }, include: assetDetailInclude })
  if (!asset) throw new ChecklistError('NOT_FOUND', 'Asset not found')
  return toAssetDetailDTO(asset)
}

export async function getAssetsByUser(userId: string): Promise<AssetDTO[]> {
  const active = await prisma.assetAssignment.findMany({
    where: { userId, returnedAt: null },
    select: { assetId: true },
  })
  const assetIds = active.map((a: { assetId: string }) => a.assetId)
  if (assetIds.length === 0) return []

  const rows = await prisma.asset.findMany({
    where: { id: { in: assetIds } },
    include: assetListInclude,
    orderBy: { createdAt: 'desc' },
  })
  return Promise.all(rows.map(toAssetDTO))
}
