import { prisma } from '../../../shared/lib/prisma'
import { projectRoleWhereClause } from '../../projects/projects.service'
import { defineTool, makeError, makeOk, z } from '../mcp.tool-wrapper'

const inputSchema = z.object({ projectId: z.string().uuid() })
type Input = z.infer<typeof inputSchema>

export const getProjectRepositoriesTool = defineTool<Input, { repositories: unknown[] }>({
  name: 'get_project_repositories',
  description:
    'List repository metadata mapped to an accessible project. Mapping ids are follow-up handles and must not be displayed to users.',
  inputSchema,
  handler: async (input, ctx) => {
    if (ctx.role === 'CLIENT' || process.env.GITHUB_INTEGRATION_ENABLED !== 'true') {
      return makeError('not_found', 'Project not found or no access')
    }
    const project = await prisma.project.findFirst({
      where: {
        id: input.projectId,
        deletedAt: null,
        ...projectRoleWhereClause(ctx.userId, ctx.role),
      },
      select: { id: true },
    })
    if (!project) return makeError('not_found', 'Project not found or no access')
    const repositories = await prisma.projectRepository.findMany({
      where: { projectId: project.id },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        fullName: true,
        visibility: true,
        configuredBranch: true,
        githubDefaultBranch: true,
        status: true,
        lastCommitSha: true,
      },
    })
    return makeOk({ repositories })
  },
})
