import { defineTool, makeError, makeOk, z } from '../mcp.tool-wrapper'
import { appendDocContent, canAccessDoc } from '../../docs/docs.service'
import { markdownToTiptapHtml } from '../../docs/docs.import.markdown'
import { denyIfReadOnly } from '../lib/write-roles'

const inputSchema = z.object({
  docId: z.string().uuid(),
  contentMarkdown: z.string().min(1).max(200_000),
  heading: z.string().max(200).optional(),
})

type Input = z.infer<typeof inputSchema>
type Output = { id: string; updatedAt: string }

export const appendToDocTool = defineTool<Input, Output>({
  name: 'append_to_doc',
  description:
    "Add Markdown content to the end of an existing doc without rewriting the rest. Optionally pass a `heading` and we'll prepend it as an H2 above the new section — useful for marking AI-added sections (e.g. heading: 'Action Items — 2026-05-10'). Atomic: concurrent appends to the same doc don't lose each other's content. Cheaper than update_doc for routines that incrementally grow a doc. Requires EDIT/CREATOR permission.",
  inputSchema,
  handler: async (input, ctx) => {
    const denied = denyIfReadOnly(ctx.role)
    if (denied) return denied
    const { allowed, permission } = await canAccessDoc(ctx.userId, input.docId, ctx.role)
    if (!allowed) return makeError('not_found', 'Doc not found or no access')
    if (permission === 'VIEW')
      return makeError('access_denied', 'You have view-only access to this doc')

    const fullMarkdown = input.heading
      ? `## ${input.heading}\n\n${input.contentMarkdown}`
      : input.contentMarkdown
    const htmlSuffix = markdownToTiptapHtml(fullMarkdown)

    try {
      const doc = await appendDocContent(ctx.userId, input.docId, htmlSuffix)
      return makeOk({ id: doc.id, updatedAt: doc.updatedAt.toISOString() })
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      if (msg === 'DOC_NOT_FOUND') return makeError('not_found', 'Doc not found')
      return makeError('internal_error', msg)
    }
  },
})
