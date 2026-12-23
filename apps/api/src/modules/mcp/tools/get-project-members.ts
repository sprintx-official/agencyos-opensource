import { prisma } from '../../../shared/lib/prisma'
import { projectScopeWhere } from '../lib/project-workspace-access'
import { defineTool, makeError, makeOk, z } from '../mcp.tool-wrapper'

const inputSchema = z.object({
  projectId: z.string().uuid(),
  query: z.string().trim().min(1).max(120).optional(),
})

type Input = z.infer<typeof inputSchema>

interface ProjectMemberItem {
  id: string
  name: string
  role: string
}

interface ProjectMemberRow {
  role: string
  user: {
    id: string
    firstName: string
    lastName: string
  }
}

type Output = {
  project: { id: string; name: string }
  items: ProjectMemberItem[]
}

export const getProjectMembersTool = defineTool<Input, Output>({
  name: 'get_project_members',
  description:
    'List current members of an accessible project for exact individual-mention resolution. Use the returned ids only as tool handles. If multiple members have the requested name, ask the user which person they mean.',
  inputSchema,
  handler: async (input, ctx) => {
    const project = await prisma.project.findFirst({
      where: {
        id: input.projectId,
        deletedAt: null,
        ...projectScopeWhere(ctx),
      },
      select: { id: true, name: true },
    })
    if (!project) return makeError('not_found', 'Project not found or access denied')

    const members: ProjectMemberRow[] = await prisma.projectMember.findMany({
      where: { projectId: project.id },
      orderBy: [{ assignedAt: 'asc' }, { id: 'asc' }],
      select: {
        role: true,
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
          },
        },
      },
    })

    const query = normalize(input.query ?? '')
    const items = members
      .map((member) => ({
        id: member.user.id,
        name: [member.user.firstName, member.user.lastName].filter(Boolean).join(' ').trim(),
        role: member.role,
      }))
      .filter((member) => !query || normalize(member.name).includes(query))

    return makeOk({
      project: { id: project.id, name: project.name },
      items,
    })
  },
})

function normalize(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLocaleLowerCase()
}
