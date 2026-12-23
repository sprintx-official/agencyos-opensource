import sanitizeHtml from 'sanitize-html'
import type { Prisma } from '@prisma/client'
import { isBdEquivalent, type TeamsDestination } from '@agencyos/types'

export class TeamsError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message)
  }
}
export interface TeamsUser {
  userId: string
  role: string
}
export function requireStaff(user: TeamsUser) {
  if (!['OWNER', 'BD', 'BD_MANAGER', 'BD_INTERN', 'BUILDER', 'HR', 'TEAM_LEAD'].includes(user.role))
    throw new TeamsError('Teams access is for staff only', 403)
}
export function projectScope(user: TeamsUser): Prisma.ProjectWhereInput {
  if (user.role === 'OWNER' || user.role === 'BD_MANAGER' || user.role === 'TEAM_LEAD') return {}
  if (isBdEquivalent(user.role))
    return {
      OR: [
        { createdById: user.userId },
        { members: { some: { userId: user.userId } } },
        {
          account: {
            OR: [{ createdById: user.userId }, { assignments: { some: { userId: user.userId } } }],
          },
        },
      ],
    }
  return { members: { some: { userId: user.userId } } }
}
export function accountScope(user: TeamsUser): Prisma.AccountWhereInput {
  if (user.role === 'OWNER' || user.role === 'BD_MANAGER') return {}
  if (isBdEquivalent(user.role))
    return {
      OR: [{ createdById: user.userId }, { assignments: { some: { userId: user.userId } } }],
    }
  return { id: { in: [] } }
}
export function destinationScope(
  user: TeamsUser,
  destination: TeamsDestination,
): Prisma.TeamsChatWhereInput {
  requireStaff(user)
  if (Number(!!destination.accountId) + Number(!!destination.projectId) !== 1)
    throw new TeamsError('Choose one account or project')
  if (destination.projectId)
    return {
      project: {
        id: destination.projectId,
        deletedAt: null,
        account: { deletedAt: null },
        ...projectScope(user),
      },
    }
  return {
    OR: [
      {
        projectId: null,
        account: { id: destination.accountId, deletedAt: null, ...accountScope(user) },
      },
      {
        project: {
          accountId: destination.accountId,
          deletedAt: null,
          account: { deletedAt: null },
          ...projectScope(user),
        },
      },
    ],
  }
}
export function graphPageUrl(value: string, resource: string): string {
  let url: URL
  try {
    url = new URL(value)
  } catch {
    throw new TeamsError('Invalid Microsoft page URL')
  }
  const segments = (path: string) =>
    path.split('/').map((segment) => {
      const decoded = decodeURIComponent(segment)
      if (decoded.includes('/') || decoded.includes('\\'))
        throw new TeamsError('Invalid Microsoft page URL')
      return decoded
    })
  if (
    url.origin !== 'https://graph.microsoft.com' ||
    url.username ||
    url.password ||
    url.hash ||
    JSON.stringify(segments(url.pathname)) !== JSON.stringify(segments(`/v1.0${resource}`))
  )
    throw new TeamsError('Invalid Microsoft page URL')
  return url.href
}
export function safeTeamsUrl(value?: string | null): string | null {
  try {
    const url = new URL(value ?? '')
    return url.protocol === 'https:' &&
      !url.username &&
      !url.password &&
      ['teams.microsoft.com', 'teams.cloud.microsoft'].includes(url.hostname)
      ? url.href
      : null
  } catch {
    return null
  }
}
export function teamsText(value: string): string {
  const stripped = sanitizeHtml(
    value.replace(/<br\s*\/?\s*>/gi, '\n').replace(/<\/(p|div)>/gi, '\n'),
    {
      allowedTags: [],
      allowedAttributes: {},
    },
  )
  const entities: Record<string, string> = {
    amp: '&',
    lt: '<',
    gt: '>',
    quot: '"',
    apos: "'",
    nbsp: ' ',
  }
  return stripped
    .replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (whole, entity: string) => {
      if (!entity.startsWith('#')) return entities[entity.toLowerCase()] ?? whole
      const code =
        entity[1]?.toLowerCase() === 'x'
          ? parseInt(entity.slice(2), 16)
          : parseInt(entity.slice(1), 10)
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : ''
    })
    .trim()
    .slice(0, 200000)
}
