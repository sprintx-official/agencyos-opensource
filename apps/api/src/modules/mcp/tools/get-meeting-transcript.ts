import { defineTool, makeError, makeOk, z } from '../mcp.tool-wrapper'
import { isBdEquivalent } from '@agencyos/types'
import { prisma } from '../../../shared/lib/prisma'
import { roleWhereClause as meetingRoleWhereClause } from '../../meetings/meetings.service'
import { projectRoleWhereClause } from '../../projects/projects.service'
import { paragraphChunk } from '../lib/chunking'

const inputSchema = z.object({
  meetingId: z.string().uuid(),
  chunk: z.preprocess((value) => (value === 0 ? 1 : value), z.number().int().min(1).default(1)),
})

type Input = z.infer<typeof inputSchema>

type Output = {
  meetingId: string
  chunk: number
  totalChunks: number
  hasMore: boolean
  text: string
  charRange: [number, number]
}

export const getMeetingTranscriptTool = defineTool<Input, Output>({
  name: 'get_meeting_transcript',
  description:
    'Fetch a meeting transcript using one-based chunk numbers. Chunk 0 is accepted as an alias for the first chunk. If transcriptChunks > 1 from get_meetings, call this multiple times — once per chunk — to get the full transcript.',
  inputSchema,
  handler: async (input, ctx) => {
    const directAccess = meetingRoleWhereClause(ctx.userId, ctx.role)
    const access =
      ctx.role === 'OWNER'
        ? {}
        : ctx.role === 'BUILDER' || isBdEquivalent(ctx.role)
          ? {
              OR: [
                directAccess,
                {
                  project: {
                    is: {
                      deletedAt: null,
                      ...projectRoleWhereClause(ctx.userId, ctx.role),
                    },
                  },
                },
              ],
            }
          : directAccess
    const meeting = await prisma.meeting.findFirst({
      where: {
        id: input.meetingId,
        deletedAt: null,
        ...access,
      },
      select: {
        id: true,
        transcript: true,
        projectId: true,
      },
    })

    if (!meeting) {
      return makeError('not_found', 'Meeting not found or access denied')
    }

    if (!meeting.transcript) {
      return makeError('not_found', 'Meeting has no transcript')
    }

    // Split transcript into chunks
    const chunks = paragraphChunk(meeting.transcript)
    const totalChunks = chunks.length

    if (input.chunk < 1 || input.chunk > totalChunks) {
      return makeError('invalid_input', 'Chunk out of range', {
        chunk: input.chunk,
        totalChunks,
      })
    }

    // Calculate character range
    let charStart = 0
    for (let i = 0; i < input.chunk - 1; i++) {
      charStart += chunks[i].length
    }
    const chunkText = chunks[input.chunk - 1]
    const charEnd = charStart + chunkText.length

    return makeOk({
      meetingId: input.meetingId,
      chunk: input.chunk,
      totalChunks,
      hasMore: input.chunk < totalChunks,
      text: chunkText,
      charRange: [charStart, charEnd],
    })
  },
})
