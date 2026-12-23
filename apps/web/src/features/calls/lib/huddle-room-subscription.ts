type HuddleRoomHandler = (...args: any[]) => void

interface HuddleRoomLike {
  on: (event: any, handler: HuddleRoomHandler) => unknown
  off: (event: any, handler: HuddleRoomHandler) => unknown
}

interface HuddleRoomListener {
  event: any
  handler: HuddleRoomHandler
}

interface ActiveSubscription {
  room: HuddleRoomLike
  listeners: HuddleRoomListener[]
  subscribers: Set<symbol>
}

let activeSubscription: ActiveSubscription | null = null

function detachActiveSubscription() {
  if (!activeSubscription) return
  for (const listener of activeSubscription.listeners) {
    activeSubscription.room.off(listener.event, listener.handler)
  }
  activeSubscription = null
}

export function subscribeHuddleRoomEvents(
  room: HuddleRoomLike,
  listeners: HuddleRoomListener[],
): () => void {
  const subscriber = Symbol('huddle-room-subscriber')

  if (activeSubscription?.room !== room) {
    detachActiveSubscription()
    for (const listener of listeners) {
      room.on(listener.event, listener.handler)
    }
    activeSubscription = {
      room,
      listeners,
      subscribers: new Set<symbol>(),
    }
  }

  activeSubscription.subscribers.add(subscriber)

  let released = false
  return () => {
    if (released) return
    released = true

    if (!activeSubscription || activeSubscription.room !== room) return
    activeSubscription.subscribers.delete(subscriber)
    if (activeSubscription.subscribers.size === 0) detachActiveSubscription()
  }
}
