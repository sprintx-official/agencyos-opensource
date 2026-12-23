export type McpErrorCode =
  | 'not_found'
  | 'access_denied'
  | 'invalid_input'
  | 'invalid_cursor'
  | 'chunk_out_of_range'
  | 'internal_error'

export interface McpToolError {
  code: McpErrorCode
  message: string
  details?: Record<string, unknown>
}

export type McpToolResult<T> = { ok: true; data: T } | { ok: false; error: McpToolError }
