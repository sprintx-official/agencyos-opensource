import type { HuddleWindowCallState, HuddleWindowPresence } from '../store/huddle-store'

const HUDDLE_PRESENCE_CHANNEL = 'huddle-window-presence'
export const HUDDLE_WINDOW_STALE_MS = 8_000

export type HuddleWindowPresenceMessage =
  | (HuddleWindowPresence & { type: 'LIVE' })
  | { type: 'ENDED' | 'ENDED_BY_HOST' | 'JOIN_FAILED'; conversationId?: string; huddleId?: string }
  | { type: 'FOCUS'; conversationId: string; huddleId?: string }
  | {
      type: 'CONTROL'
      conversationId: string
      huddleId?: string
      action: HuddleWindowControlAction
    }

export type HuddleWindowControlAction = 'TOGGLE_MIC' | 'TOGGLE_CAM' | 'LEAVE'

type ChannelLike = {
  postMessage: (message: HuddleWindowPresenceMessage) => void
  close: () => void
}

type ListenChannelLike = {
  onmessage: ((event: MessageEvent<HuddleWindowPresenceMessage>) => void) | null
  close: () => void
}

export function buildHuddleWindowPresence(
  conversationId: string,
  huddleId: string | undefined,
  lastSeenAt = Date.now(),
  call?: HuddleWindowCallState,
): HuddleWindowPresenceMessage {
  return { type: 'LIVE', conversationId, huddleId, lastSeenAt, call }
}

export function applyHuddleWindowPresenceMessage(
  message: HuddleWindowPresenceMessage,
  actions: {
    getHuddleWindow?: () => HuddleWindowPresence | null
    setHuddleWindow: (presence: HuddleWindowPresence | null) => void
    setEndedByHost: (value: boolean) => void
  },
): void {
  if (message.type === 'LIVE' && message.conversationId) {
    const previous = actions.getHuddleWindow?.()
    actions.setHuddleWindow({
      conversationId: message.conversationId,
      huddleId: message.huddleId,
      lastSeenAt: typeof message.lastSeenAt === 'number' ? message.lastSeenAt : Date.now(),
      call:
        message.call ??
        (previous?.conversationId === message.conversationId ? previous.call : undefined),
    })
    return
  }
  if (
    message.type === 'ENDED' ||
    message.type === 'ENDED_BY_HOST' ||
    message.type === 'JOIN_FAILED'
  ) {
    if (
      actions.getHuddleWindow &&
      !shouldApplyHuddleWindowTerminalMessage(message, actions.getHuddleWindow())
    ) {
      return
    }
    actions.setHuddleWindow(null)
    if (message.type === 'ENDED_BY_HOST') actions.setEndedByHost(true)
  }
}

export function shouldApplyHuddleWindowTerminalMessage(
  message: Extract<
    HuddleWindowPresenceMessage,
    { type: 'ENDED' | 'ENDED_BY_HOST' | 'JOIN_FAILED' }
  >,
  current: HuddleWindowPresence | null,
): boolean {
  if (!current) return true
  if (!message.conversationId && !message.huddleId) return false
  if (message.conversationId && message.conversationId !== current.conversationId) return false
  if (message.huddleId && message.huddleId !== current.huddleId) return false
  return true
}

export function postHuddleWindowPresence(
  message: HuddleWindowPresenceMessage,
  channelFactory: () => ChannelLike = () => new BroadcastChannel(HUDDLE_PRESENCE_CHANNEL),
): void {
  let channel: ChannelLike | null = null
  try {
    channel = channelFactory()
    channel.postMessage(message)
  } catch {
    void 0
  } finally {
    try {
      channel?.close()
    } catch {
      void 0
    }
  }
}

export function subscribeHuddleWindowPresence(
  onMessage: (message: HuddleWindowPresenceMessage) => void,
  channelFactory: () => ListenChannelLike = () => new BroadcastChannel(HUDDLE_PRESENCE_CHANNEL),
): () => void {
  let channel: ListenChannelLike | null = null
  try {
    channel = channelFactory()
    channel.onmessage = (event) => {
      onMessage(event.data)
    }
  } catch {
    return () => {}
  }

  let closed = false
  return () => {
    if (closed) return
    closed = true
    try {
      if (channel) channel.onmessage = null
      channel?.close()
    } catch {
      void 0
    }
  }
}

export function requestHuddleWindowFocus(args: {
  conversationId: string
  huddleId?: string
  channelFactory?: () => ChannelLike
}): void {
  postHuddleWindowPresence(
    { type: 'FOCUS', conversationId: args.conversationId, huddleId: args.huddleId },
    args.channelFactory,
  )
}

export function requestHuddleWindowControl(args: {
  conversationId: string
  huddleId?: string
  action: HuddleWindowControlAction
  channelFactory?: () => ChannelLike
}): void {
  postHuddleWindowPresence(
    {
      type: 'CONTROL',
      conversationId: args.conversationId,
      huddleId: args.huddleId,
      action: args.action,
    },
    args.channelFactory,
  )
}
