import { defineTool, makeError, makeOk, z } from '../mcp.tool-wrapper'
import { updateDoc, canAccessDoc } from '../../docs/docs.service'
import { markdownToTiptapHtml } from '../../docs/docs.import.markdown'
import { denyIfReadOnly } from '../lib/write-roles'

const inputSchema = z
  .object({
    docId: z.string().uuid(),
    title: z.string().min(1).max(500).optional(),
    contentMarkdown: z.string().max(500_000).optional(),
  })
  .refine((d) => d.title !== undefined || d.contentMarkdown !== undefined, {
    message: 'Provide title and/or contentMarkdown',
  })

type Input = z.infer<typeof inputSchema>
type Output = { id: string; title: string; updatedAt: string }

export const updateDocTool = defineTool<Input, Output>({
  name: 'update_doc',
  description:
    "Replace a doc's title and/or body. contentMarkdown is full replacement — for additive changes use append_to_doc instead. Markdown converts to Tiptap HTML server-side; searchText only refreshes when contentMarkdown is provided (title-only edits don't affect search_docs hits). Requires EDIT or CREATOR permission on the doc, plus OWNER/BD/BUILDER/TEAM_LEAD role.",
  inputSchema,
  handler: async (input, ctx) => {
    const denied = denyIfReadOnly(ctx.role)
    if (denied) return denied
    const { allowed, permission } = await canAccessDoc(ctx.userId, input.docId, ctx.role)
    if (!allowed) return makeError('not_found', 'Doc not found or no access')
    if (permission === 'VIEW')
      return makeError('access_denied', 'You have view-only access to this doc')

    try {
      const data: { title?: string; content?: string } = {}
      if (input.title !== undefined) data.title = input.title
      if (input.contentMarkdown !== undefined) {
        data.content = markdownToTiptapHtml(input.contentMarkdown)
      }
      const doc = await updateDoc(ctx.userId, input.docId, data)
      return makeOk({
        id: doc.id,
        title: doc.title,
        updatedAt: doc.updatedAt.toISOString(),
      })
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      if (msg === 'MAX_PINNED')
        return makeError('invalid_input', 'Account already has 5 pinned docs')
      if (msg === 'CANNOT_LINK_SUBPAGE')
        return makeError(
          'invalid_input',
          'Cannot relink a sub-page; only top-level docs can be moved',
        )
      if (msg === 'PROJECT_NOT_FOUND') return makeError('not_found', 'Linked project not found')
      return makeError('internal_error', msg)
    }
  },
})
