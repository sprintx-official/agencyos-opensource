import { makeError } from '../mcp.errors'
import { BD_ROLES } from '@agencyos/types'

const WRITE_ROLES = new Set<string>(['OWNER', ...BD_ROLES, 'BUILDER', 'TEAM_LEAD'])

export function denyIfReadOnly(role: string) {
  if (WRITE_ROLES.has(role)) return null
  return makeError(
    'access_denied',
    `Writes require OWNER/BD/BUILDER/TEAM_LEAD role (you are ${role})`,
  )
}
