import type Anthropic from '@anthropic-ai/sdk'
import { z } from 'zod'
import type { PreparedRepositoryContext } from '../../github/github-context.service'
import type { RepositoryContextPlan } from '../../github/repository-context-plan'
import { runToolForContext, toolsForContext } from '../../mcp/mcp.server'
import type { ToolContext } from '../../mcp/mcp.tool-wrapper'
import type { AgentToolResponse } from './agent-tool-response'
import {
  buildRepositoryAccessTools,
  createRepositoryAccessHandler,
  REPOSITORY_MCP_TOOL_NAMES,
} from './repository-access'
import { buildWorkspacePrompt } from './workspace-prompt'
import { buildRepositoryDynamicTools, createRepositoryToolHandler } from './repository-tool-defs'

type Tool = Anthropic.Beta.Messages.BetaToolUnion
type ResultContent = Anthropic.Beta.Messages.BetaToolResultBlockParam['content']

const NAMESPACE_SEPARATOR = '__'
const MAX_RESULT_CHARS = 120_000
const SUPPORTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp']

interface NamespacedTool {
  name: string
  description: string
  inputSchema: Record<string, unknown>
}

export interface GhaziToolbox {
  tools: () => Tool[]
  run: (name: string, input: unknown) => Promise<{ content: ResultContent; isError: boolean }>
}

export function createGhaziToolbox(params: {
  ctx: ToolContext
  patToken: string
  plan: RepositoryContextPlan | undefined
  repositories: PreparedRepositoryContext[]
  workspace: string
  sourceRestricted: boolean
  signal: AbortSignal
}): GhaziToolbox {
  const agencyTools = toolsForContext(params.ctx).filter(
    (tool) => !params.plan?.toolSelection || !REPOSITORY_MCP_TOOL_NAMES.includes(tool.name),
  )
  const accessHandler = params.plan?.toolSelection
    ? createRepositoryAccessHandler({
        plan: params.plan,
        repositories: params.repositories,
        workspace: params.workspace,
        patToken: params.patToken,
        signal: params.signal,
      })
    : null
  const sourceHandler = createRepositoryToolHandler(params.repositories, params.signal)

  const tools = (): Tool[] => {
    const list: Tool[] = agencyTools.map((tool) => ({
      name: tool.name,
      description: tool.description,
      input_schema: objectSchema(z.toJSONSchema(tool.inputSchema, { io: 'input' })),
    }))
    if (accessHandler) list.push(...namespaced(buildRepositoryAccessTools()))
    if (params.repositories.length > 0) {
      list.push(...namespaced(buildRepositoryDynamicTools(params.repositories)))
    }
    if (!params.sourceRestricted && params.plan?.mode !== 'source') {
      list.push({ type: 'web_search_20260209', name: 'web_search', max_uses: 5 })
    }
    return list
  }

  const run = async (name: string, input: unknown) => {
    const [namespace, tool] = splitName(name)
    if (namespace === 'repository_access' && accessHandler) {
      const response = await accessHandler({ namespace, tool, arguments: input })
      const result = fromAgentResponse(response)
      if (tool !== 'load_source' || !response.success || !params.plan) return result
      const restrictions = buildWorkspacePrompt(
        '',
        params.repositories,
        params.plan.notices,
        params.plan.allowSourceSnippet,
        true,
        true,
      ).trim()
      return { ...result, content: `${result.content}\n\n${restrictions}` }
    }
    if (namespace === 'repository' && params.repositories.length > 0) {
      return fromAgentResponse(await sourceHandler({ namespace, tool, arguments: input }))
    }
    const agencyTool = namespace === null ? agencyTools.find((t) => t.name === tool) : undefined
    if (!agencyTool) return { content: `Unknown tool: ${name}`, isError: true }
    const result = await runToolForContext(agencyTool, input, params.ctx)
    return { content: toResultContent(result), isError: !result.ok }
  }

  return { tools, run }
}

function namespaced(groups: Array<{ name: string; tools: NamespacedTool[] }>): Tool[] {
  return groups.flatMap((group) =>
    group.tools.map((tool) => ({
      name: `${group.name}${NAMESPACE_SEPARATOR}${tool.name}`,
      description: tool.description,
      input_schema: objectSchema(tool.inputSchema),
    })),
  )
}

function splitName(name: string): [string | null, string] {
  const index = name.indexOf(NAMESPACE_SEPARATOR)
  if (index === -1) return [null, name]
  return [name.slice(0, index), name.slice(index + NAMESPACE_SEPARATOR.length)]
}

function objectSchema(
  schema: Record<string, unknown>,
): Anthropic.Beta.Messages.BetaTool.InputSchema {
  const { $schema: _ignored, ...rest } = schema
  return { ...rest, type: 'object' } as Anthropic.Beta.Messages.BetaTool.InputSchema
}

function fromAgentResponse(response: AgentToolResponse) {
  return {
    content: clip(response.contentItems.map((item) => item.text).join('\n')),
    isError: !response.success,
  }
}

function toResultContent(result: { ok: boolean; data?: unknown }): ResultContent {
  const data = result.data as { kind?: string; content?: unknown; mimeType?: string } | undefined
  if (
    result.ok &&
    data?.kind === 'image' &&
    typeof data.content === 'string' &&
    SUPPORTED_IMAGE_TYPES.includes(data.mimeType ?? 'image/jpeg')
  ) {
    const { content, mimeType, ...rest } = data
    return [
      {
        type: 'image',
        source: {
          type: 'base64',
          media_type: (mimeType ?? 'image/jpeg') as
            | 'image/jpeg'
            | 'image/png'
            | 'image/gif'
            | 'image/webp',
          data: content,
        },
      },
      { type: 'text', text: JSON.stringify({ ok: true, data: { ...rest, kind: 'image' } }) },
    ]
  }
  return clip(JSON.stringify(result))
}

function clip(text: string): string {
  if (text.length <= MAX_RESULT_CHARS) return text
  return `${text.slice(0, MAX_RESULT_CHARS)}\n[truncated: result exceeded ${MAX_RESULT_CHARS} characters; narrow the request]`
}
