import type { TeamDailyDTO, TeamHoursUserRow, TeamMonthlyDTO, TeamWeeklyDTO } from '@agencyos/types'
import type { Period } from './lib/period'

export interface ScopeArgs {
  teamId: string
  period: Period
  date: Date
  memberId?: string | null
}

interface DashboardUser {
  id: string
  firstName: string
  lastName: string
  avatarUrl?: string | null
}

export type ListStatus = 'all' | 'active' | 'completed'

export interface DeliverableDTO {
  id: string
  title: string
  dueDate: string | null
  status: string
  project: { id: string; name: string }
  account: { id: string; name: string } | null
  assignee: DashboardUser | null
}

export interface TeamProjectDTO {
  id: string
  name: string
  status: string
  account: { id: string; name: string } | null
  deliverableProgress: { total: number; completed: number }
}

export interface TaskDTO {
  id: string
  title: string
  status: string
  priority: string
  dueDate: string | null
  project: { id: string; name: string } | null
  assignee: DashboardUser
}

export interface BlockerDTO {
  id: string
  title: string
  status: string
  blockerFrom: string | null
  dueDate: string | null
  project: { id: string; name: string } | null
  assignee: DashboardUser
}

export interface SummaryDTO {
  dueInPeriod: number
  overdueDeliverables: number
  openTasks: number
  highPriorityTasks: number
  hoursTotal: number
  capacityPercent: number | null
  workingDays: number
}

export interface UnestimatedTaskDTO {
  id: string
  title: string
  project: { id: string; name: string } | null
}

export interface CapacityDTO {
  estimatedHours: number
  availableHours: number
  headroom: number
  percent: number | null
  unestimatedCount: number
  unestimatedTasks: UnestimatedTaskDTO[]
  workingDays: number
}

export interface TeamHoursResult {
  days: string[]
  groups: Array<{ role: string; users: TeamHoursUserRow[] }>
}

export type AttendanceResult =
  | { period: 'day'; daily: TeamDailyDTO }
  | { period: 'week'; weekly: TeamWeeklyDTO }
  | { period: 'month'; monthly: TeamMonthlyDTO }

export interface MeetingDTO {
  id: string
  title: string
  startTime: string
  endTime: string | null
  meetingType: string
  platform: string
  account: { id: string; name: string } | null
  project: { id: string; name: string } | null
  attendeeNames: string[]
  hasTranscript: boolean
}
