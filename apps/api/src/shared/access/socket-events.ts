import type { ModuleKey } from '@agencyos/types'
import { mayUse } from './access-state'

/** Module and write level of every client socket event. An unlisted event is refused. */
export const SOCKET_EVENTS: Record<string, { module: ModuleKey; write: boolean }> = {
  'chat:join': { module: 'conversations', write: false },
  'chat:leave': { module: 'conversations', write: false },
  'chat:read': { module: 'conversations', write: false },
  'chat:thread:read': { module: 'conversations', write: false },
  'chat:typing': { module: 'conversations', write: false },
  'chat:send': { module: 'conversations', write: true },
  'chat:edit': { module: 'conversations', write: true },
  'chat:delete': { module: 'conversations', write: true },
  'chat:pin': { module: 'conversations', write: true },
  'chat:react': { module: 'conversations', write: true },
  'chat:forward': { module: 'conversations', write: true },
  'ghazi:ask': { module: 'conversations', write: true },
  'blocker:lock:check': { module: 'blockers', write: false },
  'blocker:lock:acquire': { module: 'blockers', write: true },
  'blocker:lock:heartbeat': { module: 'blockers', write: true },
  'blocker:lock:release': { module: 'blockers', write: true },
}

export function maySendEvent(userId: string, event: string): boolean {
  const known = SOCKET_EVENTS[event]
  if (known) return mayUse(userId, [known.module], known.write)
  // Built-in roles may send anything they could before.
  return mayUse(userId, [])
}
