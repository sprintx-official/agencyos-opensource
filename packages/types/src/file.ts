export type FileType =
  | 'DOCUMENT'
  | 'IMAGE'
  | 'SPREADSHEET'
  | 'DESIGN'
  | 'TRANSCRIPT'
  | 'VIDEO'
  | 'OTHER'

export interface FileShareInfo {
  id: string
  fileId: string
  userId: string
  createdAt: string
  user?: { id: string; firstName: string; lastName: string; avatarUrl?: string | null }
}

export interface FileInfo {
  id: string
  fileName: string
  fileSize: number
  mimeType: string
  storageKey: string
  storageUrl: string
  fileType: FileType
  uploadedById: string
  messageId: string | null
  projectId: string | null
  accountId: string | null
  deliverableId: string | null
  isPublic: boolean
  publicSlug: string | null
  createdAt: string
  updatedAt: string
  // Relations (optional, populated by includes)
  uploadedBy?: { id: string; firstName: string; lastName: string; avatarUrl?: string | null }
  project?: { id: string; name: string } | null
  account?: { id: string; name: string } | null
  shares?: FileShareInfo[]
}

export interface FileListResponse {
  data: FileInfo[]
  meta: {
    total: number
    page: number
    limit: number
    totalPages: number
  }
}
