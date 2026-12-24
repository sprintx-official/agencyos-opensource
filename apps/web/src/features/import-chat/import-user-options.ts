import type { TeamMemberOption } from './types'

const roleOrder: Record<TeamMemberOption['role'], number> = {
  BD: 0,
  BD_MANAGER: 0,
  OWNER: 1,
  BD_INTERN: 2,
  CLIENT: 3,
  BUILDER: 4,
  TEAM_LEAD: 4,
  HR: 5,
}

const roleLabels: Record<TeamMemberOption['role'], string> = {
  BD: 'BD',
  BD_MANAGER: 'BD Manager',
  OWNER: 'Owner',
  BD_INTERN: 'BD Intern',
  CLIENT: 'Client',
  BUILDER: 'Builder',
  TEAM_LEAD: 'Team Lead',
  HR: 'HR',
}

export function sortImportUsers(users: TeamMemberOption[]): TeamMemberOption[] {
  return [...users].sort(
    (a, b) =>
      Number(a.status === 'INACTIVE') - Number(b.status === 'INACTIVE') ||
      roleOrder[a.role] - roleOrder[b.role] ||
      `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`, undefined, {
        sensitivity: 'base',
      }) ||
      a.id.localeCompare(b.id),
  )
}

export function importUserLabel(user: TeamMemberOption): string {
  return `${user.firstName} ${user.lastName}${user.role ? ` · ${roleLabels[user.role]}` : ''}${user.status === 'INACTIVE' ? ' · Inactive' : ''}`
}
