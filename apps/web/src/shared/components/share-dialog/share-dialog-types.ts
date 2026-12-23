import type { ReactNode } from 'react'

export interface RoleOption {
  value: string
  label: string
}

export interface SharePerson {
  id: string
  userId: string
  name: string
  avatarUrl?: string | null
  level?: string
  locked?: boolean
  badge?: string
}

export interface ShareCandidate {
  id: string
  firstName: string
  lastName: string
  avatarUrl?: string | null
  email?: string
  status?: 'ACTIVE' | 'INACTIVE'
  badge?: string
  implicitAccess?: string
  accessLabel?: string
  implicitRank?: number
}

export interface PublicLinkConfig {
  enabled: boolean
  url: string
  onToggle: (next: boolean) => void
  onSetPassword?: (password: string) => void
  passwordSet?: boolean
}

interface TeamShareBase {
  name: string
  badge?: string
  memberIds?: string[]
  level?: string
}

type TeamShareConfig = TeamShareBase &
  (
    | { onShareAll: (userIds: string[]) => void | Promise<unknown> }
    | {
        shared: boolean
        sharedAccessLabel: string
        onToggleShared: (next: boolean) => void | Promise<unknown>
      }
  )

export interface ShareDialogProps {
  open: boolean
  onClose: () => void
  title: string
  subtitle?: string
  people: SharePerson[]
  levels?: RoleOption[]
  onAdd: (userId: string, level?: string) => void | Promise<unknown>
  onUpdateLevel?: (userId: string, level: string) => void
  onRemove: (userId: string) => void | Promise<unknown>
  candidates: ShareCandidate[]
  excludeUserIds?: string[]
  publicLink?: PublicLinkConfig
  team?: TeamShareConfig
  topContent?: ReactNode
  bottomContent?: ReactNode
  pending?: boolean
  loading?: boolean
  defaultLevel?: string
  readOnly?: boolean
}
