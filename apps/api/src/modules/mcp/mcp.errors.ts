import type { McpErrorCode, McpToolResult } from '@agencyos/types'

export type { McpErrorCode, McpToolResult }

export function makeOk<T>(data: T): McpToolResult<T> {
  return { ok: true, data }
}

export function makeError(
  code: McpErrorCode,
  message: string,
  details?: Record<string, unknown>,
): McpToolResult<never> {
  return { ok: false, error: { code, message, ...(details ? { details } : {}) } }
}
