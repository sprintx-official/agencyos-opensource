import { defineTool, makeError, makeOk, z } from '../mcp.tool-wrapper'
import { prisma } from '../../../shared/lib/prisma'
import { bdWhereClause } from '../../accounts/accounts.service'
import { decodeCursor, keysetWhere, paginateRows } from '../lib/pagination'
import { countChunks } from '../lib/chunking'
import type { MeetingPlatform, MeetingType } from '@prisma/client'

const inputSchema = z.object({
  accountId: z.string().uuid(),
  cursor: z.string().optional(),
  limit: z.number().int().min(1).max(50).default(20),
  includeArchived: z.boolean().default(false),
})

type Input = z.infer<typeof inputSchema>

interface Participant {
  id?: string
  name: string
  email?: string
  role: 'host' | 'attendee'
  isClient: boolean
}

interface MeetingItem {
  id: string
  title: string
  startTime: string
  endTime: string
  platform: MeetingPlatform
  meetingType: MeetingType
  participants: Participant[]
  recordingLink: string | null
  keyOutcomes: string | null
  transcriptAvailable: boolean
  transcriptSize: number
  transcriptChunks: number
}

type Output = {
  items: MeetingItem[]
  totalCount: number
  hasMore: boolean
  nextCursor: string | null
}

export const getMeetingsTool = defineTool<Input, Output>({
  name: 'get_meetings',
  description:
    'List meetings for an account. Transcripts are not included — call get_meeting_transcript to fetch transcript content by chunk. This tool never silently truncates. If hasMore is true, call again with cursor until it is false.',
  inputSchema,
  handler: async (input, ctx) => {
    // Access gate: verify user can access this account via BD clause
    const account = await prisma.account.findFirst({
      where: {
        ...bdWhereClause(ctx.userId, ctx.role),
        id: input.accountId,
        deletedAt: null,
      },
      select: { id: true },
    })

    if (!account) {
      return makeError('not_found', 'Account not found or access denied')
    }

    // Build deletedAt filter
    const deletedAtFilter = input.includeArchived ? {} : { deletedAt: null }

    // Get total count
    const totalCount = await prisma.meeting.count({
      where: {
        accountId: input.accountId,
        ...deletedAtFilter,
      },
    })

    // Build cursor where clause if needed
    let cursorWhere: Record<string, unknown> = {}
    if (input.cursor) {
      const decoded = decodeCursor(input.cursor)
      if (!decoded) {
        return makeError('invalid_cursor', 'Invalid cursor format')
      }
      cursorWhere = keysetWhere('startTime', decoded)
    }

    // Fetch meetings with attendees
    const meetings = await prisma.meeting.findMany({
      where: {
        accountId: input.accountId,
        ...deletedAtFilter,
        ...cursorWhere,
      },
      orderBy: [{ startTime: 'desc' }, { id: 'desc' }],
      take: input.limit,
      include: {
        attendees: {
          select: {
            id: true,
            userId: true,
            accountContactId: true,
            externalName: true,
            user: { select: { id: true, firstName: true, lastName: true } },
            accountContact: { select: { id: true, name: true, email: true } },
          },
        },
      },
    })

    // Map to response shape
    const items: MeetingItem[] = meetings.map((meeting: (typeof meetings)[number]) => {
      // Build participant list
      const participants: Participant[] = meeting.attendees.map(
        (attendee: (typeof meeting.attendees)[number]) => {
          let name = attendee.externalName || 'Unknown'
          let email: string | undefined
          let isClient = false

          if (attendee.user) {
            name = `${attendee.user.firstName} ${attendee.user.lastName}`.trim()
          } else if (attendee.accountContact) {
            name = attendee.accountContact.name
            email = attendee.accountContact.email ?? undefined
            isClient = true
          } else if (attendee.externalName) {
            isClient = true
          }

          return {
            id: attendee.userId || attendee.accountContactId || undefined,
            name,
            email,
            role: 'attendee' as const, // Schema doesn't have isHost field; all are attendees
            isClient,
          }
        },
      )

      const transcriptSize = meeting.transcript?.length ?? 0

      return {
        id: meeting.id,
        title: meeting.title,
        startTime: meeting.startTime.toISOString(),
        endTime: meeting.endTime.toISOString(),
        platform: meeting.platform,
        meetingType: meeting.meetingType,
        participants,
        recordingLink: meeting.recordingLink ?? null,
        keyOutcomes: meeting.keyOutcomes ?? null,
        transcriptAvailable: !!meeting.transcript,
        transcriptSize,
        transcriptChunks: countChunks(transcriptSize),
      }
    })

    const { hasMore, nextCursor } = paginateRows(
      meetings,
      input.limit,
      (m: (typeof meetings)[number]) => ({ createdAt: m.startTime.toISOString(), id: m.id }),
      totalCount,
    )

    return makeOk({
      items,
      totalCount,
      hasMore,
      nextCursor,
    })
  },
})
