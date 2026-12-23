import { defineTool, makeError, makeOk, z } from '../mcp.tool-wrapper'
import { prisma } from '../../../shared/lib/prisma'
import { hasFullOwnerReadAccess } from '../lib/owner-read-access'
import { GHAZI_USER_ID } from '../../project-assistant/ghazi.constants'

const inputSchema = z.object({
  query: z.string().trim().min(1).max(100),
  limit: z.number().int().min(1).max(20).default(10),
})

type Input = z.infer<typeof inputSchema>

interface Person {
  userId: string
  name: string
  role: string
  designation: string | null
}

export const findPeopleTool = defineTool<Input, { items: Person[] }>({
  name: 'find_people',
  description:
    'Find active AgencyOS users (teammates and client users) by first name, last name or email, to get the userId for send_message({ toUserId }). Every word in query must match. Returns userId, name, role and designation. Personal owner connections only.',
  inputSchema,
  annotations: { readOnlyHint: true },
  handler: async (input, ctx) => {
    if (!hasFullOwnerReadAccess(ctx)) {
      return makeError(
        'access_denied',
        'People search is only available on personal owner connections',
      )
    }
    const words = input.query.split(/\s+/).filter(Boolean)
    const users = await prisma.user.findMany({
      where: {
        deletedAt: null,
        status: 'ACTIVE',
        id: { not: GHAZI_USER_ID },
        AND: words.map((word) => ({
          OR: [
            { firstName: { contains: word, mode: 'insensitive' as const } },
            { lastName: { contains: word, mode: 'insensitive' as const } },
            { email: { contains: word, mode: 'insensitive' as const } },
          ],
        })),
      },
      select: { id: true, firstName: true, lastName: true, role: true, designation: true },
      orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
      take: input.limit,
    })
    return makeOk({
      items: users.map((user: (typeof users)[number]) => ({
        userId: user.id,
        name: `${user.firstName} ${user.lastName}`.trim(),
        role: user.role,
        designation: user.designation ?? null,
      })),
    })
  },
})
