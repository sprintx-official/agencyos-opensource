import Anthropic from '@anthropic-ai/sdk'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { getAnthropic, GHAZI_MODEL } from '../../../shared/lib/anthropic'
import { logger } from '../../../shared/lib/logger'
import {
  makeRepositoryContextsRemovable,
  stageRepositoryContexts,
  type PreparedRepositoryContext,
} from '../../github/github-context.service'
import {
  isRepositorySourceRestricted,
  repositoryContextUnavailableMessage,
} from '../../github/repository-context-failure'
import type { RepositoryContextPlan } from '../../github/repository-context-plan'
import { hasMcpAccess } from '../../mcp/lib/project-workspace-access'
import { serverInstructionsFor } from '../../mcp/mcp.server'
import type { ToolContext } from '../../mcp/mcp.tool-wrapper'
import { verifyPat } from '../../personal-access-tokens/pat.service'
import { prepareFinalAnswer } from './final-answer'
import { createGhaziToolbox } from './ghazi-tools'
import { repositorySelectionPrompt } from './repository-selection-prompt'
import { buildWorkspacePrompt } from './workspace-prompt'

export type GhaziAgentErrorCode =
  | 'AGENT_FAILED'
  | 'MCP_FAILED'
  | 'MCP_TRANSIENT'
  | 'REPOSITORY_CONTEXT_UNAVAILABLE'
  | 'CANCELLED'
  | 'TIMED_OUT'

export type GhaziAgentResult =
  | { ok: true; text: string }
  | { ok: false; code: GhaziAgentErrorCode; message: string }

type MessageParam = Anthropic.Beta.Messages.BetaMessageParam

const MAX_ITERATIONS = 30
const TIMEOUT_MS = 10 * 60_000
const MAX_TOKENS = 16_000

export async function runGhaziAgent(params: {
  prompt: string
  patToken: string
  repositoryPlan?: RepositoryContextPlan
  timeoutMs?: number
}): Promise<GhaziAgentResult> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), params.timeoutMs ?? TIMEOUT_MS)
  let workspace: string | null = null
  try {
    const ctx = await contextFromPat(params.patToken)
    if (!ctx) return { ok: false, code: 'MCP_FAILED', message: 'Ghazi token is not valid' }
    const plan = params.repositoryPlan
    workspace = await mkdtemp(path.join(tmpdir(), 'agencyos-ghazi-'))
    const repositories: PreparedRepositoryContext[] =
      plan?.mode === 'source' ? await stageRepositoryContexts(workspace, plan) : []
    const sourceRestricted = isRepositorySourceRestricted(plan)
    if (sourceRestricted && repositories.length === 0) {
      return {
        ok: false,
        code: 'REPOSITORY_CONTEXT_UNAVAILABLE',
        message: repositoryContextUnavailableMessage(plan),
      }
    }
    const toolbox = createGhaziToolbox({
      ctx,
      patToken: params.patToken,
      plan,
      repositories,
      workspace,
      sourceRestricted,
      signal: controller.signal,
    })
    const system = [
      serverInstructionsFor(ctx),
      buildWorkspacePrompt(
        '',
        repositories,
        plan?.notices,
        plan?.allowSourceSnippet,
        sourceRestricted,
        true,
      ),
    ]
      .map((text) => text.trim())
      .filter(Boolean)
      .join('\n\n')

    const finalText = await runLoop({
      system,
      prompt: repositorySelectionPrompt(params.prompt, plan),
      toolbox,
      signal: controller.signal,
    })
    const text = await prepareFinalAnswer({ finalText, repositories, repositoryPlan: plan })
    return { ok: true, text }
  } catch (error) {
    if (controller.signal.aborted) {
      return { ok: false, code: 'TIMED_OUT', message: 'Ghazi run timed out' }
    }
    logger.error({ err: error }, 'ghazi agent run failed')
    return { ok: false, code: failureCode(error), message: errorMessage(error) }
  } finally {
    clearTimeout(timer)
    if (workspace) await cleanup(workspace)
  }
}

async function runLoop(input: {
  system: string
  prompt: string
  toolbox: ReturnType<typeof createGhaziToolbox>
  signal: AbortSignal
}): Promise<string> {
  const client = getAnthropic()
  const messages: MessageParam[] = [{ role: 'user', content: input.prompt }]
  for (let iteration = 0; iteration < MAX_ITERATIONS; iteration += 1) {
    const response = await client.beta.messages.create(
      {
        model: GHAZI_MODEL,
        max_tokens: MAX_TOKENS,
        output_config: { effort: 'medium' },
        system: [{ type: 'text', text: input.system, cache_control: { type: 'ephemeral' } }],
        tools: input.toolbox.tools(),
        cache_control: { type: 'ephemeral' },
        messages,
      },
      { signal: input.signal },
    )
    messages.push({ role: 'assistant', content: response.content })

    if (response.stop_reason === 'refusal') throw new GhaziRefusalError()
    if (response.stop_reason === 'pause_turn') continue
    if (response.stop_reason !== 'tool_use') return textOf(response.content)

    const calls = response.content.filter(
      (block): block is Anthropic.Beta.Messages.BetaToolUseBlock => block.type === 'tool_use',
    )
    const results = await Promise.all(
      calls.map(async (call) => {
        const result = await input.toolbox.run(call.name, call.input)
        return {
          type: 'tool_result' as const,
          tool_use_id: call.id,
          content: result.content,
          is_error: result.isError,
        }
      }),
    )
    messages.push({ role: 'user', content: results })
  }
  throw new Error('Ghazi exceeded the tool-call limit')
}

function textOf(content: Anthropic.Beta.Messages.BetaContentBlock[]): string {
  return content
    .flatMap((block) => (block.type === 'text' ? [block.text] : []))
    .join('')
    .trim()
}

async function contextFromPat(patToken: string): Promise<ToolContext | null> {
  const identity = await verifyPat(patToken)
  if (!identity || !identity.pat.scopes.includes('bd:read')) return null
  if (!hasMcpAccess(identity.user.role)) return null
  return {
    patId: identity.pat.id,
    userId: identity.user.id,
    role: identity.user.role,
    scopes: identity.pat.scopes,
    bearerKind: 'pat',
  }
}

class GhaziRefusalError extends Error {
  constructor() {
    super('The model declined this request')
  }
}

function failureCode(error: unknown): GhaziAgentErrorCode {
  if (error instanceof Anthropic.RateLimitError || error instanceof Anthropic.InternalServerError) {
    return 'MCP_TRANSIENT'
  }
  if (error instanceof Anthropic.APIConnectionError) return 'MCP_TRANSIENT'
  return 'AGENT_FAILED'
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Ghazi run failed'
}

async function cleanup(workspace: string): Promise<void> {
  await makeRepositoryContextsRemovable(workspace).catch((error) => {
    logger.warn({ error }, 'failed to make Ghazi repository context removable')
  })
  await rm(workspace, { recursive: true, force: true }).catch((error) => {
    logger.warn({ error }, 'failed to remove Ghazi workspace')
  })
}
