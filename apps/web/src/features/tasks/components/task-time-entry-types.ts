import type { RefObject } from 'react'
import type { AuthUser, TaskTimeEntryInfo, UserInfo } from '@agencyos/types'

export type TaskTimeEntriesManagerProps = {
  taskId: string
  assignedUserId: string
  totalLogged: number
  entries: TaskTimeEntryInfo[]
  users: UserInfo[]
  actor: AuthUser | null
  ledMemberIds: Set<string>
  open: boolean
  onClose: () => void
  anchorRef: RefObject<HTMLElement | null>
  initialDate?: string
}

export type PopoverPosition = {
  top: number
  left: number
  width: number
}
