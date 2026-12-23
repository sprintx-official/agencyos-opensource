import type { AssetCondition, AssetStatus, AssetType } from '../types'

export { formatDate } from '@/shared/components/checklist/helpers'

const DEFAULT_ASSET_TYPES = [
  'LAPTOP',
  'DESKTOP',
  'MONITOR',
  'KEYBOARD',
  'MOUSE',
  'HEADSET',
  'TABLET',
  'PHONE',
  'PRINTER',
  'WEBCAM',
  'DOCKING_STATION',
  'CHARGER',
  'ROUTER',
  'STORAGE_DEVICE',
  'ELECTRONICS',
  'AIR_CONDITIONER',
  'WATER_DISPENSER',
  'FURNITURE',
  'ACCESS_CARD',
  'OTHER',
] as const

const ASSET_TYPE_LABEL: Record<string, string> = {
  LAPTOP: 'Laptop',
  DESKTOP: 'Desktop',
  MONITOR: 'Monitor',
  KEYBOARD: 'Keyboard',
  MOUSE: 'Mouse',
  HEADSET: 'Headset',
  TABLET: 'Tablet',
  PHONE: 'Phone',
  ACCESS_CARD: 'Access card',
  OTHER: 'Other',
  PRINTER: 'Printer',
  WEBCAM: 'Webcam',
  DOCKING_STATION: 'Docking station',
  CHARGER: 'Charger',
  ROUTER: 'Router',
  STORAGE_DEVICE: 'Storage device',
  ELECTRONICS: 'Electronics',
  AIR_CONDITIONER: 'Air conditioner',
  WATER_DISPENSER: 'Water dispenser',
  FURNITURE: 'Furniture',
}

export const ASSET_TYPE_ORDER: AssetType[] = [...DEFAULT_ASSET_TYPES]

export function assetTypeLabel(type: AssetType): string {
  if (type in ASSET_TYPE_LABEL) return ASSET_TYPE_LABEL[type]
  return type
    .toLowerCase()
    .split(/[\s_/-]+/)
    .filter(Boolean)
    .map((word) => word[0]!.toUpperCase() + word.slice(1))
    .join(' ')
}

export const STATUS_LABEL: Record<AssetStatus, string> = {
  AVAILABLE: 'Available',
  ASSIGNED: 'Assigned',
  IN_REPAIR: 'In repair',
  RETIRED: 'Retired',
}

export const STATUS_TONE: Record<AssetStatus, string> = {
  AVAILABLE: 'bg-tag-green text-tag-green-text',
  ASSIGNED: 'bg-tag-blue text-tag-blue-text',
  IN_REPAIR: 'bg-tag-amber text-tag-amber-text',
  RETIRED: 'bg-warm text-muted',
}

export const STATUS_DOT: Record<AssetStatus, string> = {
  AVAILABLE: 'bg-tag-green-text',
  ASSIGNED: 'bg-tag-blue-text',
  IN_REPAIR: 'bg-tag-amber-text',
  RETIRED: 'bg-muted/60',
}

export const CONDITION_LABEL: Record<AssetCondition, string> = {
  NEW: 'New',
  GOOD: 'Good',
  FAIR: 'Fair',
  DAMAGED: 'Damaged',
}

export const CONDITION_TONE: Record<AssetCondition, string> = {
  NEW: 'bg-tag-green text-tag-green-text',
  GOOD: 'bg-tag-blue text-tag-blue-text',
  FAIR: 'bg-tag-amber text-tag-amber-text',
  DAMAGED: 'bg-tag-red text-tag-red-text',
}

export const CONDITION_ORDER: AssetCondition[] = ['NEW', 'GOOD', 'FAIR', 'DAMAGED']
