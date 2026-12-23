export type AssetType = string

export type AssetCondition = 'NEW' | 'GOOD' | 'FAIR' | 'DAMAGED'

export type AssetServiceState = 'NONE' | 'IN_REPAIR' | 'RETIRED'

export type AssetStatus = 'AVAILABLE' | 'ASSIGNED' | 'IN_REPAIR' | 'RETIRED'

export interface AssetImageDTO {
  id: string
  assetId: string
  fileName: string
  mimeType: string
  fileSize: number
  url: string | null
  createdAt: string
}

export interface AssetAssignmentDTO {
  id: string
  assetId: string
  userId: string
  userName: string | null
  userAvatarUrl: string | null
  userActive: boolean
  assignedAt: string
  assignedById: string
  assignedByName: string | null
  returnedAt: string | null
  returnedById: string | null
  returnedByName: string | null
  assignNote: string | null
  returnNote: string | null
  returnCondition: AssetCondition | null
}

export interface AssetDTO {
  id: string
  name: string
  type: AssetType
  serial: string | null
  purchaseDate: string | null
  condition: AssetCondition
  specifications: string | null
  notes: string | null
  serviceState: AssetServiceState
  status: AssetStatus
  currentAssigneeId: string | null
  currentAssigneeName: string | null
  currentAssigneeAvatarUrl: string | null
  currentAssignedAt: string | null
  createdById: string
  createdByName: string | null
  createdAt: string
  updatedAt: string
}

export interface AssetDetailDTO extends AssetDTO {
  images: AssetImageDTO[]
  assignments: AssetAssignmentDTO[]
}
