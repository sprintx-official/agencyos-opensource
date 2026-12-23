import type { TaskStatus, UserRole } from '@agencyos/types'

export const roleLabel: Record<UserRole, string> = {
  OWNER: 'Owner',
  BD: 'Business Development',
  BD_MANAGER: 'BD Manager',
  BD_INTERN: 'BD Intern',
  BUILDER: 'Builder',
  TEAM_LEAD: 'Team Lead',
  HR: 'HR',
  CLIENT: 'Client',
}

export const accountStatusBadge: Record<string, { bg: string; text: string; label: string }> = {
  PROSPECT: { bg: 'bg-gray-100', text: 'text-gray-600', label: 'Prospect' },
  INQUIRY: { bg: 'bg-tag-amber', text: 'text-tag-amber-text', label: 'Inquiry' },
  CONTACTED: { bg: 'bg-tag-blue', text: 'text-tag-blue-text', label: 'Contacted' },
  ENGAGED: { bg: 'bg-tag-purple', text: 'text-tag-purple-text', label: 'Engaged' },
  ACTIVE: { bg: 'bg-tag-green', text: 'text-tag-green-text', label: 'Active' },
  INACTIVE: { bg: 'bg-tag-amber', text: 'text-tag-amber-text', label: 'Inactive' },
  CHURNED: { bg: 'bg-tag-red', text: 'text-tag-red-text', label: 'Churned' },
  LOST: { bg: 'bg-tag-red', text: 'text-tag-red-text', label: 'Lost' },
}

export const projectStatusBadge: Record<string, { bg: string; text: string; label: string }> = {
  PENDING: { bg: 'bg-tag-blue', text: 'text-tag-blue-text', label: 'Pending' },
  IN_PROGRESS: { bg: 'bg-tag-amber', text: 'text-tag-amber-text', label: 'In Progress' },
  REVIEW: { bg: 'bg-tag-purple', text: 'text-tag-purple-text', label: 'Review' },
  COMPLETED: { bg: 'bg-tag-green', text: 'text-tag-green-text', label: 'Completed' },
  ON_HOLD: { bg: 'bg-tag-red', text: 'text-tag-red-text', label: 'On Hold' },
  CANCELLED: { bg: 'bg-gray-100', text: 'text-gray-500', label: 'Cancelled' },
}

export const roleBadge: Record<string, { bg: string; text: string; label: string }> = {
  OWNER: { bg: 'bg-tag-purple', text: 'text-tag-purple-text', label: 'Owner' },
  BD: { bg: 'bg-tag-blue', text: 'text-tag-blue-text', label: 'BD' },
  BD_MANAGER: { bg: 'bg-tag-purple', text: 'text-tag-purple-text', label: 'BD Manager' },
  BD_INTERN: { bg: 'bg-tag-teal', text: 'text-tag-teal-text', label: 'BD Intern' },
  BUILDER: { bg: 'bg-tag-green', text: 'text-tag-green-text', label: 'Builder' },
  TEAM_LEAD: { bg: 'bg-tag-blue', text: 'text-tag-blue-text', label: 'Team Lead' },
  HR: { bg: 'bg-tag-amber', text: 'text-tag-amber-text', label: 'HR' },
  CLIENT: { bg: 'bg-tag-teal', text: 'text-tag-teal-text', label: 'Client' },
}

export const userStatusBadge: Record<string, { bg: string; text: string; label: string }> = {
  ACTIVE: { bg: 'bg-tag-green', text: 'text-tag-green-text', label: 'Active' },
  INACTIVE: { bg: 'bg-tag-red', text: 'text-tag-red-text', label: 'Inactive' },
}

export const platformStyle: Record<string, { bg: string; text: string; label: string }> = {
  SLACK: { bg: 'bg-blue-50', text: 'text-blue-600', label: 'Slack' },
  WHATSAPP: { bg: 'bg-green-50', text: 'text-green-600', label: 'WhatsApp' },
  EMAIL: { bg: 'bg-purple-50', text: 'text-purple-600', label: 'Email' },
  UPWORK: { bg: 'bg-orange-50', text: 'text-orange-600', label: 'Upwork' },
  TEAMS: { bg: 'bg-teal-50', text: 'text-teal-600', label: 'Teams' },
  FIVERR: { bg: 'bg-green-50', text: 'text-green-600', label: 'Fiverr' },
  TELEGRAM: { bg: 'bg-blue-50', text: 'text-blue-600', label: 'Telegram' },
  PROJECT_CHAT: { bg: 'bg-gray-50', text: 'text-gray-600', label: 'Project Chat' },
  INTERNAL: { bg: 'bg-gray-50', text: 'text-gray-600', label: 'Internal' },
}

export const deliverableStatusColors: Record<
  string,
  { bg: string; text: string; dot: string; label: string }
> = {
  PENDING: { bg: 'bg-tag-blue', text: 'text-tag-blue-text', dot: 'bg-blue-400', label: 'Pending' },
  IN_PROGRESS: {
    bg: 'bg-tag-amber',
    text: 'text-tag-amber-text',
    dot: 'bg-amber-400',
    label: 'In Progress',
  },
  IN_REVIEW: {
    bg: 'bg-tag-purple',
    text: 'text-tag-purple-text',
    dot: 'bg-purple-400',
    label: 'In Review',
  },
  COMPLETED: {
    bg: 'bg-tag-green',
    text: 'text-tag-green-text',
    dot: 'bg-green-400',
    label: 'Completed',
  },
  ON_HOLD: {
    bg: 'bg-orange-50',
    text: 'text-orange-600',
    dot: 'bg-orange-400',
    label: 'On Hold',
  },
  CANCELLED: { bg: 'bg-tag-red', text: 'text-tag-red-text', dot: 'bg-red-400', label: 'Cancelled' },
}

export const memberRoleColors: Record<string, { bg: string; text: string; label: string }> = {
  LEAD_BUILDER: { bg: 'bg-tag-purple', text: 'text-tag-purple-text', label: 'Lead Builder' },
  SUPPORTING_BUILDER: {
    bg: 'bg-tag-blue',
    text: 'text-tag-blue-text',
    label: 'Supporting Builder',
  },
  BD: { bg: 'bg-tag-green', text: 'text-tag-green-text', label: 'BD' },
  OBSERVER: { bg: 'bg-tag-amber', text: 'text-tag-amber-text', label: 'Observer' },
}

export const taskStatusBadge: Record<string, { bg: string; text: string; label: string }> = {
  TODO: { bg: 'bg-tag-blue', text: 'text-tag-blue-text', label: 'To Do' },
  IN_PROGRESS: { bg: 'bg-tag-amber', text: 'text-tag-amber-text', label: 'In Progress' },
  IN_REVIEW: { bg: 'bg-tag-purple', text: 'text-tag-purple-text', label: 'In Review' },
  DONE: { bg: 'bg-tag-green', text: 'text-tag-green-text', label: 'Done' },
}

export const taskPriorityBadge: Record<string, { bg: string; text: string; label: string }> = {
  LOW: { bg: 'bg-gray-100', text: 'text-gray-600', label: 'Low' },
  MEDIUM: { bg: 'bg-tag-amber', text: 'text-tag-amber-text', label: 'Medium' },
  HIGH: { bg: 'bg-tag-red', text: 'text-tag-red-text', label: 'High' },
}

export const KANBAN_COLUMNS = [
  { id: 'TODO', label: 'To Do' },
  { id: 'IN_PROGRESS', label: 'In Progress' },
  { id: 'IN_REVIEW', label: 'In Review' },
  { id: 'DONE', label: 'Done' },
] as const

export const TASK_STATUS_TAG_COLORS: Record<TaskStatus, string> = {
  TODO: 'bg-tag-blue text-tag-blue-text',
  IN_PROGRESS: 'bg-tag-amber text-tag-amber-text',
  IN_REVIEW: 'bg-tag-purple text-tag-purple-text',
  DONE: 'bg-tag-green text-tag-green-text',
}

export const BLOCKER_KANBAN_COLUMNS = [
  { id: 'PENDING', label: 'Pending' },
  { id: 'IN_PROGRESS', label: 'In Progress' },
  { id: 'RESOLVED', label: 'Resolved' },
] as const

export const DELIVERABLE_KANBAN_COLUMNS = [
  { id: 'PENDING', label: 'Pending' },
  { id: 'IN_PROGRESS', label: 'In Progress' },
  { id: 'IN_REVIEW', label: 'In Review' },
  { id: 'COMPLETED', label: 'Completed' },
  { id: 'ON_HOLD', label: 'On Hold' },
  { id: 'CANCELLED', label: 'Cancelled' },
] as const

export const CANDIDATE_KANBAN_COLUMNS = [
  { id: 'NEW_APPLICANTS', label: 'New Applicants' },
  { id: 'SCREENED', label: 'Screened' },
  { id: 'CALL_INTERVIEW', label: 'Call Interview' },
  { id: 'TECHNICAL_INTERVIEW', label: 'Technical Interview' },
  { id: 'FINAL_INTERVIEW', label: 'Final Interview' },
  { id: 'HIRED', label: 'Hired' },
  { id: 'REJECTED', label: 'Rejected' },
] as const

export const CANDIDATE_STATUS_TAG_COLORS: Record<string, string> = {
  NEW_APPLICANTS: 'bg-tag-blue text-tag-blue-text',
  SCREENED: 'bg-tag-purple text-tag-purple-text',
  CALL_INTERVIEW: 'bg-tag-amber text-tag-amber-text',
  TECHNICAL_INTERVIEW: 'bg-tag-amber text-tag-amber-text',
  FINAL_INTERVIEW: 'bg-tag-amber text-tag-amber-text',
  HIRED: 'bg-tag-green text-tag-green-text',
  REJECTED: 'bg-tag-red text-tag-red-text',
}

export const JOB_OPENING_STATUS_TAG_COLORS: Record<string, string> = {
  ACTIVE: 'bg-tag-green text-tag-green-text',
  INACTIVE: 'bg-gray-100 text-gray-600',
  CLOSED: 'bg-tag-red text-tag-red-text',
}

export const CANDIDATE_KANBAN_COLUMN_ACCENT: Record<string, { borderT: string; text: string }> = {
  NEW_APPLICANTS: { borderT: 'border-t-border', text: 'text-muted' },
  SCREENED: { borderT: 'border-t-tag-purple-text', text: 'text-tag-purple-text' },
  CALL_INTERVIEW: { borderT: 'border-t-tag-blue-text', text: 'text-tag-blue-text' },
  TECHNICAL_INTERVIEW: { borderT: 'border-t-tag-amber-text', text: 'text-tag-amber-text' },
  FINAL_INTERVIEW: { borderT: 'border-t-tag-teal-text', text: 'text-tag-teal-text' },
  HIRED: { borderT: 'border-t-tag-green-text', text: 'text-tag-green-text' },
  REJECTED: { borderT: 'border-t-tag-red-text', text: 'text-tag-red-text' },
}

export const QUESTION_CATEGORY_TAG_COLORS: Record<string, string> = {
  TECHNICAL: 'bg-tag-purple text-tag-purple-text',
  BEHAVIORAL: 'bg-tag-blue text-tag-blue-text',
  GENERAL: 'bg-warm text-muted',
  PROBLEM_SOLVING: 'bg-tag-amber text-tag-amber-text',
}

export const QUESTION_INTERVIEW_TYPE_TAG_COLORS: Record<string, string> = {
  CALL_INTERVIEW: 'bg-tag-blue text-tag-blue-text',
  TECHNICAL_INTERVIEW: 'bg-tag-purple text-tag-purple-text',
  FINAL_INTERVIEW: 'bg-tag-green text-tag-green-text',
}

export const inputClass =
  'w-full px-3.5 py-2.5 border border-border rounded-lg text-sm text-ink placeholder-muted bg-surface outline-none focus:ring-2 focus:ring-ink/20 focus:border-ink/40 transition-all'

export const labelClass = 'block text-[11px] font-medium text-muted mb-1.5 uppercase tracking-wider'

export const ACCOUNT_PIPELINE_COLUMNS = [
  { id: 'PROSPECT', label: 'Prospect' },
  { id: 'INQUIRY', label: 'Inquiry' },
  { id: 'CONTACTED', label: 'Contacted' },
  { id: 'ENGAGED', label: 'Engaged' },
] as const

export const accountSourceBadge: Record<string, { bg: string; text: string; label: string }> = {
  UPWORK: { bg: 'bg-green-50', text: 'text-green-600', label: 'Upwork' },
  FIVERR: { bg: 'bg-green-50', text: 'text-green-600', label: 'Fiverr' },
  REFERRAL: { bg: 'bg-tag-amber', text: 'text-tag-amber-text', label: 'Referral' },
  LINKEDIN: { bg: 'bg-blue-50', text: 'text-blue-600', label: 'LinkedIn' },
  WEBSITE: { bg: 'bg-tag-purple', text: 'text-tag-purple-text', label: 'Website' },
  COLD_OUTREACH: { bg: 'bg-gray-100', text: 'text-gray-600', label: 'Cold Outreach' },
  OTHER: { bg: 'bg-gray-100', text: 'text-gray-500', label: 'Other' },
}

export const opportunityStatusBadge: Record<string, { bg: string; text: string; label: string }> = {
  INBOX: { bg: 'bg-gray-100', text: 'text-gray-600', label: 'Inbox' },
  PURSUING: { bg: 'bg-tag-blue', text: 'text-tag-blue-text', label: 'Pursuing' },
  APPLIED: { bg: 'bg-tag-purple', text: 'text-tag-purple-text', label: 'Applied' },
  INTERVIEWING: { bg: 'bg-tag-amber', text: 'text-tag-amber-text', label: 'Interviewing' },
  WON: { bg: 'bg-tag-green', text: 'text-tag-green-text', label: 'Won' },
  LOST: { bg: 'bg-red-50', text: 'text-red-600', label: 'Lost' },
  SKIPPED: { bg: 'bg-gray-100', text: 'text-gray-500', label: 'Skipped' },
  ARCHIVED: { bg: 'bg-gray-50', text: 'text-gray-400', label: 'Archived' },
  NEW: { bg: 'bg-gray-100', text: 'text-gray-600', label: 'New' },
  IN_PROGRESS: { bg: 'bg-tag-amber', text: 'text-tag-amber-text', label: 'In Progress' },
}

export const LOST_REASON_LABELS: Record<string, string> = {
  NO_REPLY: 'No Reply',
  LOW_BUDGET: 'Low Budget',
  OUT_OF_SCOPE: 'Out of Scope',
  WENT_ELSEWHERE: 'Went Elsewhere',
  SCAM: 'Scam',
  OTHER: 'Other',
}

export const OPPORTUNITY_TYPE_LABELS: Record<string, string> = {
  JOB: 'Job',
  INBOUND_INQUIRY: 'Inbound Inquiry',
  OUTBOUND_INQUIRY: 'Outbound Inquiry',
}

export const opportunityTypeBadge: Record<string, { bg: string; text: string }> = {
  JOB: { bg: 'bg-orange-50', text: 'text-orange-600' },
  INBOUND_INQUIRY: { bg: 'bg-tag-green', text: 'text-tag-green-text' },
  OUTBOUND_INQUIRY: { bg: 'bg-tag-purple', text: 'text-tag-purple-text' },
}

export const PLATFORM_LABELS: Record<string, string> = {
  FIVERR: 'Fiverr',
  UPWORK: 'Upwork',
  LINKEDIN: 'LinkedIn',
  WEBSITE: 'Website',
  DIRECT: 'Direct',
  EMAIL: 'Email',
  OTHER: 'Other',
}

export const PLATFORM_BADGE: Record<string, { bg: string; text: string }> = {
  FIVERR: { bg: 'bg-green-50', text: 'text-green-600' },
  UPWORK: { bg: 'bg-orange-50', text: 'text-orange-600' },
  LINKEDIN: { bg: 'bg-blue-50', text: 'text-blue-600' },
  WEBSITE: { bg: 'bg-tag-purple', text: 'text-tag-purple-text' },
  DIRECT: { bg: 'bg-tag-green', text: 'text-tag-green-text' },
  EMAIL: { bg: 'bg-blue-50', text: 'text-blue-600' },
  OTHER: { bg: 'bg-gray-100', text: 'text-gray-500' },
}
