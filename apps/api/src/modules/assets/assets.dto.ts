import type { Prisma } from '@prisma/client'
import type {
  AssetAssignmentDTO,
  AssetCondition,
  AssetDTO,
  AssetDetailDTO,
  AssetImageDTO,
  AssetServiceState,
  AssetStatus,
  AssetType,
} from '@agencyos/types'
import { signAvatarUrl } from '../../shared/lib/avatar'
import { getPresignedUrl } from '../../shared/lib/storage'

const userName = { select: { firstName: true, lastName: true } } as const
const assignee = {
  select: { firstName: true, lastName: true, avatarUrl: true, status: true, deletedAt: true },
} as const
const imageSelect = {
  orderBy: { createdAt: 'asc' },
  select: {
    id: true,
    assetId: true,
    fileName: true,
    fileSize: true,
    mimeType: true,
    storageKey: true,
    storageUrl: true,
    createdAt: true,
  },
} as const

export const assetListInclude = {
  createdBy: userName,
  images: imageSelect,
  assignments: {
    where: { returnedAt: null },
    include: { user: assignee },
  },
} satisfies Prisma.AssetInclude

export const assetDetailInclude = {
  createdBy: userName,
  images: imageSelect,
  assignments: {
    orderBy: { assignedAt: 'desc' },
    include: {
      user: assignee,
      assignedBy: userName,
      returnedBy: userName,
    },
  },
} satisfies Prisma.AssetInclude

type ListRow = Prisma.AssetGetPayload<{ include: typeof assetListInclude }>
type DetailRow = Prisma.AssetGetPayload<{ include: typeof assetDetailInclude }>
type DetailAssignmentRow = DetailRow['assignments'][number]

function fullName(u: { firstName: string; lastName: string } | null | undefined): string | null {
  return u ? `${u.firstName} ${u.lastName}`.trim() : null
}

function isActive(u: { status: string; deletedAt: Date | null } | null | undefined): boolean {
  return u ? u.status === 'ACTIVE' && u.deletedAt === null : false
}

function dateOnly(d: Date | null): string | null {
  return d ? d.toISOString().slice(0, 10) : null
}

async function signAssetImageUrl(
  key: string | null | undefined,
  mimeType: string,
): Promise<string | null> {
  if (!key) return null
  if (key.startsWith('http://') || key.startsWith('https://')) return key
  return getPresignedUrl(key, mimeType, 24 * 60 * 60)
}

async function toAssetImageDTO(image: {
  id: string
  assetId: string
  fileName: string
  fileSize: number
  mimeType: string
  storageKey: string
  storageUrl: string | null
  createdAt: Date
}): Promise<AssetImageDTO> {
  return {
    id: image.id,
    assetId: image.assetId,
    fileName: image.fileName,
    fileSize: image.fileSize,
    mimeType: image.mimeType,
    url: await signAssetImageUrl(image.storageUrl ?? image.storageKey, image.mimeType),
    createdAt: image.createdAt.toISOString(),
  }
}

export function computeStatus(
  serviceState: AssetServiceState,
  hasActiveAssignment: boolean,
): AssetStatus {
  if (serviceState === 'RETIRED') return 'RETIRED'
  if (serviceState === 'IN_REPAIR') return 'IN_REPAIR'
  if (hasActiveAssignment) return 'ASSIGNED'
  return 'AVAILABLE'
}

async function baseAssetDTO(
  r: Omit<ListRow, 'assignments'>,
  active: ListRow['assignments'][number] | null,
): Promise<AssetDTO> {
  return {
    id: r.id,
    name: r.name,
    type: r.type as AssetType,
    serial: r.serial,
    purchaseDate: dateOnly(r.purchaseDate),
    condition: r.condition as AssetCondition,
    specifications: r.specifications,
    notes: r.notes,
    serviceState: r.serviceState as AssetServiceState,
    status: computeStatus(r.serviceState as AssetServiceState, active !== null),
    currentAssigneeId: active ? active.userId : null,
    currentAssigneeName: active ? fullName(active.user) : null,
    currentAssigneeAvatarUrl: active ? await signAvatarUrl(active.user?.avatarUrl) : null,
    currentAssignedAt: active ? active.assignedAt.toISOString() : null,
    createdById: r.createdById,
    createdByName: fullName(r.createdBy),
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  }
}

export async function toAssetDTO(r: ListRow): Promise<AssetDTO> {
  const active = r.assignments[0] ?? null
  return baseAssetDTO(r, active)
}

async function toAssignmentDTO(a: DetailAssignmentRow): Promise<AssetAssignmentDTO> {
  return {
    id: a.id,
    assetId: a.assetId,
    userId: a.userId,
    userName: fullName(a.user),
    userAvatarUrl: await signAvatarUrl(a.user?.avatarUrl),
    userActive: isActive(a.user),
    assignedAt: a.assignedAt.toISOString(),
    assignedById: a.assignedById,
    assignedByName: fullName(a.assignedBy),
    returnedAt: a.returnedAt ? a.returnedAt.toISOString() : null,
    returnedById: a.returnedById,
    returnedByName: fullName(a.returnedBy),
    assignNote: a.assignNote,
    returnNote: a.returnNote,
    returnCondition: a.returnCondition as AssetCondition | null,
  }
}

export async function toAssetDetailDTO(r: DetailRow): Promise<AssetDetailDTO> {
  const active = r.assignments.find((a) => a.returnedAt === null) ?? null
  const base = await baseAssetDTO(r, active)
  const images = await Promise.all(r.images.map(toAssetImageDTO))
  const assignments = await Promise.all(r.assignments.map(toAssignmentDTO))
  return { ...base, images, assignments }
}
