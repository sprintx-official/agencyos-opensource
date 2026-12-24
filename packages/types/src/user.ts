import type { ModuleAccess } from './access'
import type { ShiftSummaryDTO } from './shift'

// Mirrors Prisma UserRole/UserStatus; prisma-selects.ts catches drift at build time.
export type UserRole =
  | 'OWNER'
  | 'BD'
  | 'BD_MANAGER'
  | 'BD_INTERN'
  | 'BUILDER'
  | 'TEAM_LEAD'
  | 'HR'
  | 'CLIENT'
export type UserStatus = 'ACTIVE' | 'INACTIVE'
export type TeamRole = Exclude<UserRole, 'CLIENT'>

interface UserBase {
  attendanceTracked?: boolean
  id: string
  /** Omitted for non-OWNER/HR callers of GET /users; always present on GET /users/:id and self. */
  email?: string
  firstName: string
  lastName: string
  phone: string | null
  designation: string | null
  avatarUrl: string | null
  status: UserStatus
  timezone: string
  createdAt: string
  shift?: ShiftSummaryDTO | null
  /** Set when a custom role limits this account. */
  accessRole?: { id: string; name: string; modules?: ModuleAccess } | null
}

export type User =
  | (UserBase & { role: TeamRole; accountId?: null; clientAccount?: null })
  | (UserBase & { role: 'CLIENT'; accountId: string; clientAccount: { id: string; name: string } })

/** Minimal user identity — id, names, avatar. Safe to include in any list response. */
export interface UserPublic {
  id: string
  firstName: string
  lastName: string
  avatarUrl: string | null
}

/** UserPublic + role/status. Use when consumers need to branch on role (e.g. dashboards, admin UI). */
export interface UserSummary extends UserPublic {
  attendanceTracked?: boolean
  role: UserRole
  status: UserStatus
  shift?: ShiftSummaryDTO | null
  teamLeadId?: string | null
}

export type UserInfo = UserSummary
