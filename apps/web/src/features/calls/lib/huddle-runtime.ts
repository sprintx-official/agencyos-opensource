import type { LocalParticipant, Participant, RemoteParticipant, Room, Track } from 'livekit-client'
import type { CallVideoBackgroundPreference } from '@agencyos/types'
import { toast } from 'sonner'
import { saveVideoBackgroundPreference } from '../api/huddle-client'
import { useHuddleStore } from '../store/huddle-store'
import { setStoredHuddleDevicePreference, type HuddleDeviceKind } from './huddle-preferences'
import { parseHuddleParticipantMetadata } from './huddle-participant-metadata'
import { applyKrispNoiseFilterToLocalMic } from './krisp-noise-filter'
import { applyBackgroundVideoEffectToLocalCamera } from './background-video-effect'
import { resolveVideoBackgroundProcessorPreference } from './background-video-options'
import {
  createVideoBackgroundController,
  type VideoBackgroundSelectionResult,
} from './video-background-controller'

interface JoinDeviceIds {
  mic?: string
  speaker?: string
  cam?: string
}

interface LastConnection {
  huddleId: string
  conversationId: string
  meetingId?: string | null
  livekitUrl: string
  startedAt?: string
}

export type MediaPending = Record<'mic' | 'cam' | 'screen', boolean>

export const EMPTY_MEDIA_PENDING: MediaPending = { mic: false, cam: false, screen: false }

export const huddleRuntime: {
  room: Room | null
  lk: typeof import('livekit-client') | null
  endingForEveryone: boolean
  manualDisconnecting: boolean
  recoveringConnection: boolean
  lastConnection: LastConnection | null
  lastMediaPreferences: {
    micEnabled: boolean
    camEnabled: boolean
    deviceIds?: JoinDeviceIds
  }
} = {
  room: null,
  lk: null,
  endingForEveryone: false,
  manualDisconnecting: false,
  recoveringConnection: false,
  lastConnection: null,
  lastMediaPreferences: { micEnabled: false, camEnabled: false },
}

function rememberDevice(kind: HuddleDeviceKind, deviceId: string) {
  const current = huddleRuntime.lastMediaPreferences.deviceIds ?? {}
  if (kind === 'audioinput') {
    huddleRuntime.lastMediaPreferences = {
      ...huddleRuntime.lastMediaPreferences,
      deviceIds: { ...current, mic: deviceId },
    }
  } else if (kind === 'audiooutput') {
    huddleRuntime.lastMediaPreferences = {
      ...huddleRuntime.lastMediaPreferences,
      deviceIds: { ...current, speaker: deviceId },
    }
  } else {
    huddleRuntime.lastMediaPreferences = {
      ...huddleRuntime.lastMediaPreferences,
      deviceIds: { ...current, cam: deviceId },
    }
  }
}

export async function switchDevice(kind: HuddleDeviceKind, deviceId: string) {
  if (!deviceId) return
  setStoredHuddleDevicePreference(kind, deviceId)
  rememberDevice(kind, deviceId)
  if (!huddleRuntime.room) return
  try {
    await huddleRuntime.room.switchActiveDevice(kind, deviceId)
    if (kind === 'audioinput') void syncNoiseCancellation()
    if (kind === 'videoinput') void restoreSavedVideoBackgroundPreference()
  } catch {
    toast.error('Could not switch device')
  }
}

export async function syncNoiseCancellation(
  enabled = useHuddleStore.getState().noiseCancellationEnabled,
) {
  if (!huddleRuntime.room || !huddleRuntime.lk) return
  await applyKrispNoiseFilterToLocalMic(
    huddleRuntime.room,
    huddleRuntime.lk.Track.Source.Microphone,
    enabled,
  )
}

async function syncVideoBackgroundEffect(
  preference = useHuddleStore.getState().videoBackgroundPreference,
) {
  if (!huddleRuntime.room || !huddleRuntime.lk) return { status: 'skipped' as const }
  const result = await applyBackgroundVideoEffectToLocalCamera(
    huddleRuntime.room,
    huddleRuntime.lk.Track.Source.Camera,
    resolveVideoBackgroundProcessorPreference(preference),
  )
  if (result.status === 'enabled' || result.status === 'disabled' || result.status === 'failed') {
    useHuddleStore.getState().bumpMediaEpoch()
  }
  return result
}

const videoBackgroundController = createVideoBackgroundController({
  getCurrent: () => useHuddleStore.getState().videoBackgroundPreference,
  apply: syncVideoBackgroundEffect,
  commit: (preference) => useHuddleStore.getState().setVideoBackgroundPreference(preference),
  persist: saveVideoBackgroundPreference,
})

export function selectVideoBackgroundPreference(
  preference: CallVideoBackgroundPreference,
): Promise<VideoBackgroundSelectionResult> {
  const publication =
    huddleRuntime.room && huddleRuntime.lk
      ? huddleRuntime.room.localParticipant.getTrackPublication(
          huddleRuntime.lk.Track.Source.Camera,
        )
      : undefined
  return videoBackgroundController.select(preference, !!publication?.track)
}

export async function restoreSavedVideoBackgroundPreference(): Promise<void> {
  try {
    const result = await videoBackgroundController.restoreSaved()
    if (result.status === 'unsupported') {
      toast.error('Video backgrounds are not supported in this browser')
    } else if (result.status === 'failed-reset') {
      toast.error('Could not apply your saved background. Your camera was restored.')
    }
  } catch {
    useHuddleStore.getState().setVideoBackgroundPreference({ version: 1, mode: 'none' })
    await saveVideoBackgroundPreference({ version: 1, mode: 'none' }).catch(() => undefined)
    toast.error('Could not apply your saved background. Your camera was restored.')
  }
}

export function getRoom(): Room | null {
  return huddleRuntime.room
}

export function getParticipant(identity: string): Participant | null {
  if (!huddleRuntime.room) return null
  if (huddleRuntime.room.localParticipant.identity === identity)
    return huddleRuntime.room.localParticipant
  return huddleRuntime.room.remoteParticipants.get(identity) ?? null
}

export function getCameraTrack(identity: string): Track | null {
  if (!huddleRuntime.lk) return null
  const pub = getParticipant(identity)?.getTrackPublication(huddleRuntime.lk.Track.Source.Camera)
  return pub?.track ?? null
}

export function getScreenTrack(identity: string): Track | null {
  if (!huddleRuntime.lk) return null
  const pub = getParticipant(identity)?.getTrackPublication(
    huddleRuntime.lk.Track.Source.ScreenShare,
  )
  return pub?.track ?? null
}

export function getScreenShareIdentity(): string | null {
  if (!huddleRuntime.room || !huddleRuntime.lk) return null
  const all = [
    huddleRuntime.room.localParticipant,
    ...Array.from(huddleRuntime.room.remoteParticipants.values()),
  ]
  for (const p of all) {
    const pub = p.getTrackPublication(huddleRuntime.lk.Track.Source.ScreenShare)
    if (pub?.track) return p.identity
  }
  return null
}

export function getRemoteAudioTracks(): Track[] {
  if (!huddleRuntime.room) return []
  const out: Track[] = []
  for (const p of huddleRuntime.room.remoteParticipants.values()) {
    for (const pub of p.trackPublications.values()) {
      if (pub.kind === 'audio' && pub.track) out.push(pub.track)
    }
  }
  return out
}

export function forceDisconnect(options: { endedByHost?: boolean } = {}) {
  huddleRuntime.manualDisconnecting = true
  huddleRuntime.room?.disconnect()
  huddleRuntime.room = null
  huddleRuntime.lastConnection = null
  useHuddleStore.getState().clearActive()
  if (options.endedByHost) useHuddleStore.getState().setEndedByHost(true)
  setTimeout(() => {
    huddleRuntime.manualDisconnecting = false
  }, 0)
}

export function muteLocalMic() {
  if (!huddleRuntime.room) return
  huddleRuntime.room.localParticipant.setMicrophoneEnabled(false).catch(() => {})
}

function getParticipantMetadata(participant: RemoteParticipant | LocalParticipant): {
  isHuddleStarter?: boolean
  isAdmin?: boolean
} {
  return parseHuddleParticipantMetadata(participant.metadata)
}

function buildParticipant(p: RemoteParticipant | LocalParticipant) {
  const meta = getParticipantMetadata(p)
  return {
    identity: p.identity,
    name: p.name ?? p.identity,
    isSpeaking: p.isSpeaking,
    micOn: p.isMicrophoneEnabled,
    camOn: p.isCameraEnabled,
    isHuddleStarter: !!meta.isHuddleStarter,
  }
}

export function collectParticipants(r: Room) {
  const all = [r.localParticipant, ...Array.from(r.remoteParticipants.values())]
  return all.map(buildParticipant)
}

export function getLocalMetadata(): { isHuddleStarter?: boolean; isAdmin?: boolean } {
  if (!huddleRuntime.room) return {}
  return getParticipantMetadata(huddleRuntime.room.localParticipant)
}
