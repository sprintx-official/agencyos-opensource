interface FileShare {
  id: string
  userId: string
  user?: { id: string; firstName: string; lastName: string; avatarUrl?: string | null }
}

export interface FileRecord {
  id: string
  fileName: string
  fileType: string
  mimeType: string
  fileSize: number
  storageUrl: string
  uploadedById?: string
  accountId?: string | null
  projectId?: string | null
  isPublic?: boolean
  publicSlug?: string | null
  account?: { id: string; name: string } | null
  project?: { id: string; name: string } | null
  uploadedBy?: {
    id: string
    firstName: string
    lastName: string
    avatarUrl?: string | null
  } | null
  shares?: FileShare[]
  createdAt: string
  extractionStatus?: string
  extractionManifest?: {
    main: boolean
    transcript: boolean
    figureCount: number
    frameCount: number
  }
  detectedLang?: string | null
  errorCode?: string | null
  parentAttachmentId?: string | null
  childCount?: number
  childFailedCount?: number
  errorMessage?: string | null
}

export interface FileMeta {
  total: number
  page: number
  limit: number
  totalPages: number
}

export interface ClientOption {
  id: string
  name: string
}

export interface ProjectOption {
  id: string
  name: string
}

export const FILE_TYPE_FILTERS = [
  { label: 'All', value: '' },
  { label: 'Documents', value: 'DOCUMENT' },
  { label: 'Images', value: 'IMAGE' },
  { label: 'Spreadsheets', value: 'SPREADSHEET' },
  { label: 'Videos', value: 'VIDEO' },
  { label: 'Other', value: 'OTHER' },
]

export const SORT_OPTIONS = [
  { label: 'Most Recent', value: 'recent' },
  { label: 'Oldest First', value: 'oldest' },
  { label: 'Largest', value: 'largest' },
  { label: 'Smallest', value: 'smallest' },
  { label: 'Name A-Z', value: 'name-asc' },
]

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`
}

export function getFileTypeLabel(fileType: string): string {
  const labels: Record<string, string> = {
    DOCUMENT: 'Document',
    IMAGE: 'Image',
    SPREADSHEET: 'Spreadsheet',
    DESIGN: 'Design',
    TRANSCRIPT: 'Transcript',
    VIDEO: 'Video',
    OTHER: 'Other',
  }
  return labels[fileType] || 'Other'
}

export function getFileTypeColor(fileType: string): string {
  const colors: Record<string, string> = {
    DOCUMENT: 'bg-blue-50 text-blue-700',
    IMAGE: 'bg-green-50 text-green-700',
    SPREADSHEET: 'bg-emerald-50 text-emerald-700',
    DESIGN: 'bg-purple-50 text-purple-700',
    TRANSCRIPT: 'bg-amber-50 text-amber-700',
    VIDEO: 'bg-red-50 text-red-700',
    OTHER: 'bg-gray-50 text-gray-600',
  }
  return colors[fileType] || colors.OTHER
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}
