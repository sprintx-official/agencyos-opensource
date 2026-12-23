export interface AgentToolRequest {
  namespace: string | null
  tool: string
  arguments: unknown
}

export interface AgentToolResponse {
  contentItems: Array<{ type: 'inputText'; text: string }>
  success: boolean
}

export function dynamicToolFailure(prefix: string, code: string): AgentToolResponse {
  return {
    success: false,
    contentItems: [{ type: 'inputText', text: `${prefix} failed: ${code}` }],
  }
}
