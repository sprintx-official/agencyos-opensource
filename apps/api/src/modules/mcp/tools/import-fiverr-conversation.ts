import { isBdEquivalent } from '@agencyos/types'
import { defineTool, makeError, makeOk, z } from '../mcp.tool-wrapper'
import { agencyOsEntityUrl } from '../lib/app-url'
import {
  FiverrImportError,
  importFiverrConversation,
  type FiverrConversationImportResult,
} from '../../import/import.fiverr-mcp.service'
import type { ToolContext } from '../mcp.tool-wrapper'

const fiverrUsername = z
  .string()
  .trim()
  .min(1)
  .max(50)
  .regex(/^[A-Za-z0-9._-]+$/)

const timestamp = z
  .union([z.string().min(1), z.number().int().positive()])
  .transform((value, ctx) => {
    const ms = typeof value === 'number' ? (value < 1e12 ? value * 1000 : value) : Date.parse(value)
    if (Number.isNaN(ms)) {
      ctx.addIssue({ code: 'custom', message: 'sentAt is not a valid time' })
      return z.NEVER
    }
    return new Date(ms).toISOString()
  })

const inputSchema = z.object({
  clientUsername: fiverrUsername.describe(
    'Fiverr username of the client (the other person in the Fiverr conversation).',
  ),
  clientName: z
    .string()
    .trim()
    .max(200)
    .optional()
    .describe('Display name for a new client account. Defaults to the client username.'),
  accountId: z
    .string()
    .uuid()
    .optional()
    .describe(
      'AgencyOS account to import into. Omit to match by the client Fiverr username, or create a new account when there is no match.',
    ),
  messages: z
    .array(
      z.object({
        id: z.string().min(1).max(200).describe('Fiverr message id, used to skip repeats.'),
        senderUsername: fiverrUsername.describe('Fiverr username of whoever sent the message.'),
        text: z
          .string()
          .max(50_000)
          .nullable()
          .describe('Message text. null when Fiverr withheld it; never guess it.'),
        sentAt: timestamp.describe('When it was sent: ISO 8601 or epoch seconds/milliseconds.'),
        files: z
          .array(
            z.object({
              name: z.string().trim().min(1).max(255),
              url: z
                .string()
                .url()
                .nullable()
                .optional()
                .describe("The file's Fiverr download_url. Omit when Fiverr gives none."),
              mimeType: z.string().max(200).nullable().optional(),
            }),
          )
          .max(20)
          .optional(),
      }),
    )
    .min(1)
    .max(100),
})

type Input = z.infer<typeof inputSchema>
type Output = FiverrConversationImportResult & { appUrl: string | null }

export function canImportFiverrChats(ctx: Pick<ToolContext, 'role' | 'scopes'>): boolean {
  if (ctx.scopes.includes('bd:redact-finance')) return false
  return ctx.role === 'OWNER' || isBdEquivalent(ctx.role)
}

export const importFiverrConversationTool = defineTool<Input, Output>({
  name: 'import_fiverr_conversation',
  description:
    "Save a Fiverr inbox conversation into AgencyOS as the client's imported Fiverr chat, with its files. Read it first with the Fiverr connector's get_conversation (direction 'ascending', paging with end_cursor), then send its messages here in order, up to 100 per call; repeat calls for later pages. Map each Fiverr message to { id, senderUsername, text: body, sentAt: created time, files: attachments as { name, url: download_url, mimeType } }. Describe a custom offer in text. Messages already in AgencyOS are skipped, so calling again is safe. The client is matched by Fiverr username, or pass accountId; with no match a new account is created. Files are downloaded from Fiverr links only, 25 MB each. OWNER and BD only.",
  inputSchema,
  annotations: {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: true,
  },
  handler: async (input, ctx) => {
    if (!canImportFiverrChats(ctx)) {
      return makeError('access_denied', 'Importing chats requires an OWNER or BD connection')
    }
    try {
      const result = await importFiverrConversation(
        {
          clientUsername: input.clientUsername,
          clientName: input.clientName,
          accountId: input.accountId,
          messages: input.messages.map((m) => ({
            id: m.id,
            senderUsername: m.senderUsername,
            text: m.text,
            sentAt: m.sentAt,
            files: m.files?.map((f) => ({ name: f.name, url: f.url, mimeType: f.mimeType })),
          })),
        },
        ctx.userId,
      )
      return makeOk({
        ...result,
        appUrl: result.conversationId
          ? agencyOsEntityUrl({ type: 'conversation', id: result.conversationId })
          : null,
      })
    } catch (err) {
      if (err instanceof FiverrImportError) return makeError(err.code, err.message)
      const msg = err instanceof Error ? err.message : String(err)
      if (msg.startsWith('NOT_FOUND:')) return makeError('not_found', msg.slice(10))
      return makeError('internal_error', msg)
    }
  },
})
