import { describe, expect, it } from 'vitest'
import type { GitHubConnectionView } from '@agencyos/types'
import { connectionPresentation } from './github-connection-state'

const connected: GitHubConnectionView = {
  id: 'connection-1',
  githubUserId: '1',
  login: 'builder',
  avatarUrl: null,
  status: 'CONNECTED',
  lastVerifiedAt: null,
}

describe('GitHub connection presentation', () => {
  it('presents disconnected, connected, expired, and callback failure states', () => {
    expect(connectionPresentation(null, null).action).toBe('connect')
    expect(connectionPresentation(connected, null).label).toBe('Connected')
    expect(connectionPresentation({ ...connected, status: 'EXPIRED' }, null).action).toBe(
      'reconnect',
    )
    expect(connectionPresentation(null, 'failed').tone).toBe('error')
  })
})
