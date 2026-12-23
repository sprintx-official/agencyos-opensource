import type { RoomOptions } from 'livekit-client'

interface SelectedMediaDevices {
  mic?: string | null
  cam?: string | null
}

type HuddleAudioConstraints = MediaTrackConstraints & { voiceIsolation?: boolean }

export function preferredMediaDeviceConstraint(
  deviceId?: string | null,
): true | MediaTrackConstraints {
  const preferredId = deviceId?.trim()
  return preferredId ? { deviceId: preferredId } : true
}

export function preferredAudioDeviceConstraint(deviceId?: string | null): HuddleAudioConstraints {
  const preferredId = deviceId?.trim()
  return {
    ...(preferredId ? { deviceId: preferredId } : {}),
    noiseSuppression: true,
    echoCancellation: true,
    autoGainControl: true,
    voiceIsolation: true,
  }
}

export function createHuddleRoomOptions(micDeviceId?: string | null): RoomOptions {
  return {
    audioCaptureDefaults: preferredAudioDeviceConstraint(micDeviceId),
    publishDefaults: {
      audioPreset: { maxBitrate: 24_000 },
      dtx: true,
      red: true,
      forceStereo: false,
    },
  }
}

export function createPreviewMediaConstraints({
  micOn,
  camOn,
  selected,
}: {
  micOn: boolean
  camOn: boolean
  selected: SelectedMediaDevices
}): MediaStreamConstraints {
  return {
    audio: micOn ? preferredAudioDeviceConstraint(selected.mic) : false,
    video: camOn ? preferredMediaDeviceConstraint(selected.cam) : false,
  }
}

export function hasRequestedMedia(constraints: MediaStreamConstraints) {
  return Boolean(constraints.audio || constraints.video)
}
