/**
 * Minimal port of LiveKit's @livekit/egress-sdk EgressHelper (Apache-2.0),
 * github.com/livekit/egress template-sdk @ v1.9.1 — inlined to avoid adding a
 * runtime dependency. The egress recorder watches the Chrome console for the
 * literal "START_RECORDING" / "END_RECORDING" markers; END fires automatically
 * on room disconnect once setRoom() has been called.
 */
import type { Room } from 'livekit-client'
import { RoomEvent } from 'livekit-client'

let currentRoom: Room | undefined

export function getURLParam(name: string): string | null {
  return new URLSearchParams(window.location.search).get(name)
}

export function getLiveKitURL(): string {
  const url = getURLParam('url')
  if (!url) throw new Error('url is not found in query string')
  return url
}

export function getAccessToken(): string {
  const token = getURLParam('token')
  if (!token) throw new Error('token is not found in query string')
  return token
}

export function getLayout(): string {
  return getURLParam('layout') ?? ''
}

export function startRecording(): void {
  console.log('START_RECORDING')
}

export function endRecording(): void {
  currentRoom = undefined
  console.log('END_RECORDING')
}

export function setRoom(room: Room): void {
  if (currentRoom) currentRoom.off(RoomEvent.Disconnected, endRecording)
  currentRoom = room
  currentRoom.on(RoomEvent.Disconnected, endRecording)
}
