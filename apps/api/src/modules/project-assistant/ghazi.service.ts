import { createPat } from '../personal-access-tokens/pat.service'
import { prisma } from '../../shared/lib/prisma'
import { logger } from '../../shared/lib/logger'
import { getIO } from '../../shared/socket'
import { room } from '../../shared/socket/conversation-message-shared'
import { runGhaziAgent } from './agent/ghazi-agent'
import { postGhaziProjectMessage } from './ghazi-project-message.service'
import type { GhaziJobData } from './ghazi.queue'
import { GHAZI_FIREWALL_RULE, GHAZI_USER_ID } from './ghazi.constants'
import { ghaziReplyFailureText, planGhaziRepositoryContext } from './ghazi-source-validation'
import type { RecentMessage, RecentMessageRow } from './ghazi-message-types'

const CONTEXT_LIMIT = 12000
const PAT_TTL_MS = 60 * 24 * 60 * 60 * 1000
const PAT_REFRESH_MARGIN_MS = 24 * 60 * 60 * 1000
const patTokenCache = new Map<string, { token: string; expiresAt: number }>()

const patMintInFlight = new Map<string, Promise<string>>()

async function mintGhaziPat(actorUserId = GHAZI_USER_ID): Promise<string> {
  const cached = patTokenCache.get(actorUserId)
  if (cached && cached.expiresAt - PAT_REFRESH_MARGIN_MS > Date.now()) return cached.token
  const pending = patMintInFlight.get(actorUserId)
  if (pending) return pending

  const minting = (async () => {
    const name = `Ghazi project-chat ${actorUserId}`
    await prisma.personalAccessToken.updateMany({
      where: { userId: actorUserId, name, revokedAt: null },
      data: { revokedAt: new Date() },
    })
    const expiresAt = new Date(Date.now() + PAT_TTL_MS)
    const pat = await createPat({
      userId: actorUserId,
      name,
      scopes: ['bd:read', 'bd:redact-finance'],
      expiresAt,
    })
    patTokenCache.set(actorUserId, { token: pat.fullToken, expiresAt: expiresAt.getTime() })
    return pat.fullToken
  })().finally(() => patMintInFlight.delete(actorUserId))
  patMintInFlight.set(actorUserId, minting)
  return minting
}

function formatHistory(messages: RecentMessage[]): string {
  return messages.map((message) => `${message.senderName}: ${message.content}`).join('\n')
}

function buildFactCheckPrompt(params: {
  projectId: string
  claim: string
  recentMessages: RecentMessage[]
}): string {
  const history = formatHistory(params.recentMessages)

  return [
    'You are Ghazi, an AI teammate inside an AgencyOS project chat, doing a FACT CHECK.',
    "You have FULL access to this project's data via the AgencyOS MCP tools - use them to verify against the project's actual data before answering.",
    GHAZI_FIREWALL_RULE,
    'For repository evidence, use live metadata tools or prepared read-only source paths. Cite repository/ref/SHA/path/line, never attach source, and quote code only when the claim explicitly asks for it.',
    'A teammate posted the claim below in the project chat. Judge whether it is correct.',
    `Claim: "${params.claim}"`,
    'Lead with a one-line restatement of what they are claiming, then say clearly whether it is right, partly right, or wrong, and correct any errors - citing the specific project data. Be objective, concise and neutral. If the data does not settle it, say so plainly. Do not attach files.',
    `Bound project id: ${params.projectId}`,
    'Recent conversation for context:',
    history || '(no recent messages)',
  ]
    .join('\n\n')
    .slice(0, CONTEXT_LIMIT)
}

export function buildGhaziPrompt(params: {
  projectId: string
  recentMessages: RecentMessage[]
}): string {
  const history = formatHistory(params.recentMessages)

  const prompt = [
    'You are Ghazi, an AI teammate inside an AgencyOS project chat.',
    "You have FULL access to this project's data via the AgencyOS MCP tools - use them (get_project_summary, get_deliverables, get_docs, search_meetings, get_files, search_messages, etc.) to answer accurately before making claims.",
    GHAZI_FIREWALL_RULE,
    'When asked about the latest client update, act like a customer-support manager relaying to the build team: gather the newest client messages, files and links; use download_file to READ the contents of each file before judging it.',
    'Relay only what the builders actually need. If a file is a whole asset they need as-is (a design/logo/spec file) and it contains nothing sensitive, attach it by adding a line on its own that is exactly `ATTACH: <attachmentId>` (one line per file, using the attachment id from get_files/search_files). If only part of a file is useful, extract just that info as text and do NOT attach the file. Skip small-talk or irrelevant items entirely.',
    'NEVER attach or quote anything financial (amounts, pricing, invoices, contracts), personal/PII, or platform info. If a file is financial/sensitive, do not attach it and do not repeat its numbers.',
    'Answer concisely and practically.',
    'For repository evidence, use live metadata tools or prepared read-only source paths. Cite repository/ref/SHA/path/line, never attach source, and quote code only when the triggering message explicitly asks for it.',
    `Bound project id: ${params.projectId}`,
    'Recent conversation:',
    history || '(no recent messages)',
  ].join('\n\n')

  return prompt.slice(0, CONTEXT_LIMIT)
}

function emitGhaziTypingOff(conversationId: string): void {
  getIO().to(room(conversationId)).emit('ghazi:typing', { conversationId, on: false })
}

export async function runGhaziReply(job: GhaziJobData): Promise<void> {
  try {
    const recentMessages = await loadRecentMessages(job.conversationId)
    const isFactCheck = job.mode === 'factcheck' && !!job.targetMessageId
    const claim = isFactCheck ? await loadClaim(job.targetMessageId!) : null
    const prompt = isFactCheck
      ? buildFactCheckPrompt({
          projectId: job.projectId,
          claim: claim!,
          recentMessages,
        })
      : buildGhaziPrompt({
          projectId: job.projectId,
          recentMessages,
        })
    const repositoryPlan = await planGhaziRepositoryContext({
      projectId: job.projectId,
      prompt: job.content,
      referenceContext: formatHistory(recentMessages).slice(-8_000),
      actorUserId: job.triggeredById ?? '',
    })
    let text: string
    try {
      const patToken = await mintGhaziPat(job.triggeredById)
      const result = await runGhaziAgent({ prompt, patToken, repositoryPlan })
      text = result.ok ? result.text : ghaziReplyFailureText(repositoryPlan.mode, result)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Code validation failed'
      text = ghaziReplyFailureText(repositoryPlan.mode, { message, code: 'AGENT_FAILED' })
    }

    const { text: cleanText, attachmentIds } = parseAttachDirectives(text.trim())
    if (!cleanText && attachmentIds.length === 0) {
      logger.error({ conversationId: job.conversationId }, 'ghazi reply was empty')
      emitGhaziTypingOff(job.conversationId)
      return
    }

    await deliverGhaziReply({
      conversationId: job.conversationId,
      triggerMessageId: job.triggerMessageId,
      text: cleanText,
      attachmentIds,
      factCheckOf: isFactCheck ? job.targetMessageId : undefined,
    })
  } catch (err) {
    logger.error({ err, conversationId: job.conversationId }, 'ghazi reply failed')
    emitGhaziTypingOff(job.conversationId)
    throw err
  }
}

function parseAttachDirectives(reply: string): { text: string; attachmentIds: string[] } {
  const ids: string[] = []
  const kept = reply.split('\n').filter((line) => {
    const match = line.match(/^\s*ATTACH:\s*([0-9a-fA-F-]{8,})\s*$/)
    if (match) {
      ids.push(match[1])
      return false
    }
    return true
  })
  return { text: kept.join('\n').trim(), attachmentIds: [...new Set(ids)].slice(0, 5) }
}

async function loadClaim(messageId: string): Promise<string> {
  const message = await prisma.message.findUnique({
    where: { id: messageId },
    select: { content: true },
  })
  return (message?.content ?? '').slice(0, 2000)
}

async function loadRecentMessages(conversationId: string): Promise<RecentMessage[]> {
  const messages: RecentMessageRow[] = await prisma.message.findMany({
    where: { conversationId, deletedAt: null },
    orderBy: [{ sentAt: 'desc' }, { id: 'desc' }],
    take: 20,
    select: {
      senderId: true,
      id: true,
      senderType: true,
      content: true,
      metadata: true,
      sender: { select: { firstName: true, lastName: true } },
    },
  })

  return messages.reverse().map((message) => ({
    id: message.id,
    senderId: message.senderId,
    senderType: message.senderType,
    senderName: senderName(message),
    content: message.content,
    metadata: message.metadata,
  }))
}

function senderName(message: {
  senderId: string | null
  senderType: string
  sender: { firstName: string; lastName: string } | null
}): string {
  if (message.senderId === GHAZI_USER_ID) return 'Ghazi'
  const name = [message.sender?.firstName, message.sender?.lastName].filter(Boolean).join(' ')
  return name || message.senderType
}

async function deliverGhaziReply(params: {
  conversationId: string
  triggerMessageId: string
  text: string
  attachmentIds: string[]
  factCheckOf?: string
}): Promise<void> {
  const result = await postGhaziProjectMessage(params)
  if (!result) throw new Error('ghazi delivery failed: conversation not found')
}
