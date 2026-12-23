import type { HuddleStatus } from '../store/huddle-store'

export const HUDDLE_ROOM_DELETED_REASON = 5

interface HuddleDisconnectRecoveryInput {
  huddleId?: string | null
  status?: HuddleStatus | null
  reason?: number
  endingForEveryone?: boolean
  manualDisconnecting?: boolean
}

export function shouldRecoverHuddleDisconnect(input: HuddleDisconnectRecoveryInput): boolean {
  if (!input.huddleId) return false
  if (input.endingForEveryone || input.manualDisconnecting) return false
  if (input.reason === HUDDLE_ROOM_DELETED_REASON) return false
  return input.status === 'live' || input.status === 'reconnecting'
}

type HuddleConnectionTone = 'live' | 'reconnecting' | 'connecting' | 'ended'

export function getHuddleConnectionDisplay(status: HuddleStatus): {
  label: string
  tone: HuddleConnectionTone
  pulsing: boolean
} {
  if (status === 'reconnecting') {
    return { label: 'Reconnecting', tone: 'reconnecting', pulsing: true }
  }
  if (status === 'connecting') {
    return { label: 'Connecting', tone: 'connecting', pulsing: true }
  }
  if (status === 'ended') {
    return { label: 'Disconnected', tone: 'ended', pulsing: false }
  }
  return { label: 'Huddle', tone: 'live', pulsing: true }
}

export function isHuddleLiveForMediaControls(status: HuddleStatus | null | undefined): boolean {
  return status === 'live'
}

export function clearHuddleDisconnectIntentFlags(): {
  endingForEveryone: false
  manualDisconnecting: false
} {
  return {
    endingForEveryone: false,
    manualDisconnecting: false,
  }
}
