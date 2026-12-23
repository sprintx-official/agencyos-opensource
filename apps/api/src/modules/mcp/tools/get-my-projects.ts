import { type Prisma } from '@prisma/client'
import { prisma } from '../../../shared/lib/prisma'
import { agencyOsEntityUrl } from '../lib/app-url'
import { defineTool, makeOk, z } from '../mcp.tool-wrapper'

function myProjectSelect(userId: string) {
  return {
    id: true,
    name: true,
    status: true,
    members: { where: { userId }, select: { role: true }, take: 1 },
    conversations: {
      where: { type: 'PROJECT_CHAT' as const, deletedAt: null },
      select: { id: true, title: true },
      take: 1,
    },
  } satisfies Prisma.ProjectSelect
}

type MyProjectRow = Prisma.ProjectGetPayload<{ select: ReturnType<typeof myProjectSelect> }>

const inputSchema = z.object({
  limit: z.number().int().min(1).max(200).default(100),
})

type Input = z.infer<typeof inputSchema>

interface MyProjectItem {
  id: string
  name: string
  status: string
  myRole: string | null
  chat: { conversationId: string; title: string | null } | null
  appUrl: string
}

type Output = { items: MyProjectItem[]; totalCount: number; hasMore: boolean }

export const getMyProjectsTool = defineTool<Input, Output>({
  name: 'get_my_projects',
  description:
    "List the projects you are a member of, with your project role and each project's internal chat. Pass chat.conversationId to get_messages or search_messages to read or search that project's internal chat. Start here before using any other project tool.",
  inputSchema,
  handler: async (input, ctx) => {
    const where = { deletedAt: null, members: { some: { userId: ctx.userId } } }
    const [totalCount, rows]: [number, MyProjectRow[]] = await Promise.all([
      prisma.project.count({ where }),
      prisma.project.findMany({
        where,
        orderBy: { name: 'asc' },
        take: input.limit,
        select: myProjectSelect(ctx.userId),
      }),
    ])

    const items = rows.map((project) => {
      const chat = project.conversations[0]
      return {
        id: project.id,
        name: project.name,
        status: project.status,
        myRole: project.members[0]?.role ?? null,
        chat: chat ? { conversationId: chat.id, title: chat.title } : null,
        appUrl: agencyOsEntityUrl({ type: 'project', id: project.id }),
      }
    })

    return makeOk({ items, totalCount, hasMore: totalCount > items.length })
  },
})
