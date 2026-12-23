// Cross-tab dedup: the OS tag collapses toasts but every tab still plays a sound

const CHANNEL_NAME = 'agency-notifications'
const WINDOW_MS = 2000

type Broadcast = { tag: string; timestamp: number }

const recentlySeen = new Map<string, number>()
let channel: BroadcastChannel | null = null

function getChannel(): BroadcastChannel | null {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return null
  if (channel) return channel
  try {
    channel = new BroadcastChannel(CHANNEL_NAME)
    channel.onmessage = (evt: MessageEvent<Broadcast>) => {
      const { tag, timestamp } = evt.data ?? {}
      if (tag) recentlySeen.set(tag, timestamp)
    }
  } catch {
    channel = null
  }
  return channel
}

export function claimNotification(tag: string): boolean {
  const ch = getChannel()
  if (!ch) return true
  const now = Date.now()
  const seen = recentlySeen.get(tag)
  if (seen && now - seen < WINDOW_MS) return false
  recentlySeen.set(tag, now)
  try {
    ch.postMessage({ tag, timestamp: now } satisfies Broadcast)
  } catch {
    void 0
  }
  if (recentlySeen.size > 50) {
    for (const [k, t] of recentlySeen) {
      if (now - t > WINDOW_MS * 5) recentlySeen.delete(k)
    }
  }
  return true
}
