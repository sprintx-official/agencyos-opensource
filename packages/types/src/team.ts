export interface TeamMemberUser {
  id: string
  firstName: string
  lastName: string
  email: string
  role: string
  avatarUrl?: string | null
}

export interface TeamInfo {
  id: string
  name: string
  teamLead: TeamMemberUser
  members: TeamMemberUser[]
  createdAt: string
}
