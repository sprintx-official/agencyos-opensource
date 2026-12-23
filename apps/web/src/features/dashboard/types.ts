export interface DashboardStats {
  upcomingMeetings: Array<{
    id: string
    title: string
    date: string
    startTime?: string
    account?: { id: string; name: string } | null
    project?: { id: string; name: string } | null
  }>
  upcomingDeadlines: Array<{
    id: string
    name: string
    endDate: string
    status: string
    project?: { id: string; name: string } | null
  }>
  unfinishedDeliverables: Array<{
    id: string
    name: string
    status: 'PENDING' | 'IN_PROGRESS' | 'IN_REVIEW' | 'ON_HOLD'
    internalDeadline: string | null
    project: { id: string; name: string }
    assignedTo: {
      id: string
      firstName: string | null
      lastName: string | null
      avatarUrl?: string | null
    } | null
  }>
  fiverrLeads: Array<{
    id: string
    title: string
    budget: string | null
    status: 'NEW' | 'PURSUING' | 'IN_PROGRESS'
  }>
  recentBlockers: Array<{
    id: string
    title: string
    status: 'PENDING' | 'IN_PROGRESS' | 'RESOLVED'
    createdAt: string
    project?: { id: string; name: string } | null
    assignedTo?: {
      id: string
      firstName: string
      lastName: string
      avatarUrl?: string | null
    } | null
  }>
}
