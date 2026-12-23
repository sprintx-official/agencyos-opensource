import crypto from 'node:crypto'
import { z } from 'zod'
import type { ZodSchema } from 'zod'
import type { ToolAnnotations } from '@modelcontextprotocol/sdk/types.js'
import { logger } from '../../shared/lib/logger'
import { writeAuditLog } from './mcp.audit'
import { makeError, makeOk, type McpToolResult } from './mcp.errors'

export interface ToolContext {
  patId: string
  userId: string
  role: string
  scopes: string[]
  bearerKind?: 'pat' | 'oauth'
}

export interface ToolDefinition<Input, Output> {
  name: string
  description: string
  inputSchema: ZodSchema
  annotations?: ToolAnnotations
  handler: (input: Input, ctx: ToolContext) => Promise<McpToolResult<Output>>
}

export type WrappedTool = (rawInput: unknown, ctx: ToolContext) => Promise<McpToolResult<unknown>>

export function defineTool<Input, Output>(
  def: ToolDefinition<Input, Output>,
): {
  name: string
  description: string
  inputSchema: ZodSchema
  annotations?: ToolAnnotations
  run: WrappedTool
} {
  const run: WrappedTool = async (rawInput, ctx) => {
    const start = Date.now()
    const parsed = def.inputSchema.safeParse(rawInput)
    if (!parsed.success) {
      const result = makeError('invalid_input', 'Input failed validation', {
        issues: parsed.error.issues,
      })
      writeAuditLog({
        patId: ctx.patId,
        bearerKind: ctx.bearerKind,
        userId: ctx.userId,
        tool: def.name,
        args: rawInput,
        ok: false,
        errorCode: 'invalid_input',
        durationMs: Date.now() - start,
      })
      return result
    }

    try {
      const result = await def.handler(parsed.data as Input, ctx)
      writeAuditLog({
        patId: ctx.patId,
        bearerKind: ctx.bearerKind,
        userId: ctx.userId,
        tool: def.name,
        args: parsed.data,
        ok: result.ok,
        errorCode: result.ok ? undefined : result.error?.code,
        durationMs: Date.now() - start,
      })
      return result
    } catch (err: unknown) {
      const correlationId = crypto.randomUUID()
      logger.error({ err, tool: def.name, correlationId, userId: ctx.userId }, 'mcp tool threw')
      const result = makeError('internal_error', 'Internal error', { correlationId })
      writeAuditLog({
        patId: ctx.patId,
        bearerKind: ctx.bearerKind,
        userId: ctx.userId,
        tool: def.name,
        args: parsed.data,
        ok: false,
        errorCode: 'internal_error',
        durationMs: Date.now() - start,
      })
      return result
    }
  }
  return {
    name: def.name,
    description: def.description,
    inputSchema: def.inputSchema,
    annotations: def.annotations,
    run,
  }
}

export { z, makeOk, makeError }
