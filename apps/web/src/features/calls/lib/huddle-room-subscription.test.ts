import { describe, expect, it, vi } from 'vitest'
import { subscribeHuddleRoomEvents } from './huddle-room-subscription'

type Handler = (...args: unknown[]) => void

class FakeRoom {
  readonly handlers = new Map<string | symbol, Set<Handler>>()
  readonly on = vi.fn((event: string | symbol, handler: Handler) => {
    const set = this.handlers.get(event) ?? new Set<Handler>()
    set.add(handler)
    this.handlers.set(event, set)
  })

  readonly off = vi.fn((event: string | symbol, handler: Handler) => {
    this.handlers.get(event)?.delete(handler)
  })

  emit(event: string | symbol, ...args: unknown[]) {
    for (const handler of this.handlers.get(event) ?? []) handler(...args)
  }
}

describe('huddle room subscription', () => {
  it('binds LiveKit room listeners once while multiple consumers are mounted', () => {
    const room = new FakeRoom()
    const onParticipant = vi.fn()
    const onDisconnected = vi.fn()
    const listeners = [
      { event: 'participantConnected', handler: onParticipant },
      { event: 'disconnected', handler: onDisconnected },
    ]

    const releaseFirst = subscribeHuddleRoomEvents(room, listeners)
    const releaseSecond = subscribeHuddleRoomEvents(room, listeners)

    expect(room.on).toHaveBeenCalledTimes(2)

    room.emit('participantConnected')
    expect(onParticipant).toHaveBeenCalledTimes(1)

    releaseFirst()
    expect(room.off).not.toHaveBeenCalled()

    releaseSecond()
    expect(room.off).toHaveBeenCalledTimes(2)
  })

  it('moves the listener binding when reconnect creates a new LiveKit room', () => {
    const oldRoom = new FakeRoom()
    const nextRoom = new FakeRoom()
    const listener = { event: 'reconnected', handler: vi.fn() }

    const releaseOld = subscribeHuddleRoomEvents(oldRoom, [listener])
    const releaseNext = subscribeHuddleRoomEvents(nextRoom, [listener])

    expect(oldRoom.off).toHaveBeenCalledTimes(1)
    expect(nextRoom.on).toHaveBeenCalledTimes(1)

    releaseOld()
    expect(nextRoom.off).not.toHaveBeenCalled()

    releaseNext()
    expect(nextRoom.off).toHaveBeenCalledTimes(1)
  })
})
