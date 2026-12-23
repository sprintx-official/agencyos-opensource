import { formatFileSize } from '@/shared/lib/format'

export { formatFileSize }

export type { TaskInfo, UserInfo } from '@agencyos/types'

export interface ProjectInfo {
  id: string
  name: string
  status?: string
}

export interface AccountInfo {
  id: string
  name: string
}
