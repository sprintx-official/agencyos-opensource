import { defineTool, makeError, makeOk, z } from '../mcp.tool-wrapper'
import { createDoc, canAccessDoc } from '../../docs/docs.service'
import { markdownToTiptapHtml } from '../../docs/docs.import.markdown'
import { logActivity } from '../../../shared/lib/activity'
import { denyIfReadOnly } from '../lib/write-roles'
import { denyAccountScope } from '../lib/project-workspace-access'
import { canLinkDoc } from '../lib/doc-link-access'

const inputSchema = z.object({
  title: z.string().min(1).max(500),
  contentMarkdown: z.string().max(500_000).optional(),
  projectId: z.string().uuid().optional(),
  accountId: z.string().uuid().optional(),
  deliverableId: z.string().uuid().optional(),
  parentId: z.string().uuid().optional(),
})

type Input = z.infer<typeof inputSchema>
type Output = { id: string; title: string; createdAt: string }

export const createDocTool = defineTool<Input, Output>({
  name: 'create_doc',
  description:
    "Create a new doc inside AgencyOS. Pass title + Markdown content (we convert to Tiptap HTML server-side so the doc renders correctly in the editor). Optionally link to a project, account, deliverable, or nest under a parent doc. Use this for AI-generated outputs you want to land in AgencyOS — daily briefs, meeting summaries, brief analyses. The doc's searchText auto-populates so search_docs picks it up immediately. Requires OWNER/BD/BUILDER/TEAM_LEAD role, and access to whatever you link; builders and team leads link only to their own projects.",
  inputSchema,
  handler: async (input, ctx) => {
    const denied = denyIfReadOnly(ctx.role) ?? denyAccountScope(ctx, input.accountId)
    if (denied) return denied
    if (
      !(await canLinkDoc(ctx, {
        accountId: input.accountId,
        projectId: input.projectId,
        deliverableId: input.deliverableId,
      }))
    ) {
      return makeError('access_denied', 'No access to the linked account, project or deliverable')
    }
    if (input.parentId) {
      const { allowed, permission } = await canAccessDoc(ctx.userId, input.parentId, ctx.role)
      if (!allowed || permission === 'VIEW') {
        return makeError('access_denied', 'No edit access to parent doc')
      }
    }
    try {
      const html = input.contentMarkdown ? markdownToTiptapHtml(input.contentMarkdown) : ''
      const doc = await createDoc(ctx.userId, {
        title: input.title,
        content: html,
        projectId: input.projectId ?? null,
        accountId: input.accountId ?? null,
        deliverableId: input.deliverableId ?? null,
        parentId: input.parentId ?? null,
      })
      logActivity({
        userId: ctx.userId,
        action: 'CREATED',
        entityType: 'DOC',
        entityId: doc.id,
        description: `Created doc "${doc.title}" via MCP`,
      })
      return makeOk({
        id: doc.id,
        title: doc.title,
        createdAt: doc.createdAt.toISOString(),
      })
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      if (msg === 'MAX_PINNED')
        return makeError('invalid_input', 'Account already has 5 pinned docs')
      if (msg === 'PARENT_NOT_FOUND') return makeError('not_found', 'Parent doc not found')
      if (msg === 'MAX_DEPTH') return makeError('invalid_input', 'Doc tree max depth reached')
      return makeError('internal_error', msg)
    }
  },
})
