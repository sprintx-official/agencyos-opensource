import type { GitHubConnectionView } from '@agencyos/types'

type GitHubCallbackResult = 'connected' | 'failed' | null

export function connectionPresentation(
  connection: GitHubConnectionView | null,
  callbackResult: GitHubCallbackResult,
) {
  if (callbackResult === 'failed') {
    return { label: 'Connection failed', action: 'connect' as const, tone: 'error' as const }
  }
  if (!connection) {
    return { label: 'Not connected', action: 'connect' as const, tone: 'neutral' as const }
  }
  if (connection.status === 'CONNECTED') {
    return { label: 'Connected', action: 'none' as const, tone: 'success' as const }
  }
  return { label: 'Reconnect required', action: 'reconnect' as const, tone: 'warning' as const }
}
