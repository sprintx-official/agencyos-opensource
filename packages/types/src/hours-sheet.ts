import type { UserPublic, UserRole } from './user'

export interface PersonRef {
  id: string
  firstName: string
  lastName: string
}

export interface WeeklyHoursRow {
  deliverableId: string | null
  deliverableName: string
  projectId: string
  projectName: string
  taskId: string | null
  taskTitle: string | null
  days: Record<string, number>
  total: number
}

export interface WeeklyHoursResponse {
  rows: WeeklyHoursRow[]
  dailyTotals: Record<string, number>
  benchDays: Record<string, number>
  weekTotal: number
  benchTotal: number
  user: PersonRef
}

export interface HoursSheetShareInfo {
  id: string
  grantedTo: PersonRef
  subjectUser: PersonRef
  createdAt: string
}

export interface ShareableUser {
  id: string
  firstName: string
  lastName: string
  role: UserRole
}

export interface TeamHoursDayBreakdownEntry {
  projectId: string
  projectName: string
  hours: number
  taskId?: string
  userId?: string
  taskTitle?: string
  timerStartedAt?: string
  isRunningTimer?: boolean
}

export interface TeamHoursDay {
  /** ISO date string (YYYY-MM-DD). */
  date: string
  total: number
  breakdown: TeamHoursDayBreakdownEntry[]
}

export interface TeamHoursUserRow {
  user: UserPublic
  daily: TeamHoursDay[]
}

export interface TeamHoursGroup {
  role: 'BUILDER' | 'BD' | 'BD_MANAGER' | 'BD_INTERN'
  users: TeamHoursUserRow[]
}

export interface TeamHoursResponse {
  /** ISO date string (YYYY-MM-DD) for Monday of the week. */
  weekStart: string
  /** Seven ISO date strings, Monday through Sunday. */
  days: string[]
  groups: TeamHoursGroup[]
}
