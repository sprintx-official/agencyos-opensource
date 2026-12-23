import { useState, useCallback, useRef } from 'react'
import { toast } from 'sonner'
import { useHuddleStore } from '../store/huddle-store'
import { preferredAudioDeviceConstraint } from '../lib/device-constraints'
import {
  EMPTY_MEDIA_PENDING,
  huddleRuntime,
  restoreSavedVideoBackgroundPreference,
  syncNoiseCancellation,
  type MediaPending,
} from '../lib/huddle-runtime'

export function useHuddleMediaControls({
  screenOn,
  setLocalMediaState,
}: {
  screenOn: boolean
  setLocalMediaState: ReturnType<typeof useHuddleStore.getState>['setLocalMediaState']
}) {
  const [mediaPending, setMediaPending] = useState<MediaPending>(EMPTY_MEDIA_PENDING)
  const mediaPendingRef = useRef<MediaPending>(EMPTY_MEDIA_PENDING)

  const setMediaControlPending = useCallback((control: keyof MediaPending, pending: boolean) => {
    mediaPendingRef.current = { ...mediaPendingRef.current, [control]: pending }
    setMediaPending(mediaPendingRef.current)
  }, [])

  const toggleMic = useCallback(() => {
    if (!huddleRuntime.room || mediaPendingRef.current.mic) return
    const r = huddleRuntime.room
    const next = !r.localParticipant.isMicrophoneEnabled
    setMediaControlPending('mic', true)
    r.localParticipant
      .setMicrophoneEnabled(
        next,
        next
          ? preferredAudioDeviceConstraint(huddleRuntime.lastMediaPreferences.deviceIds?.mic)
          : undefined,
      )
      .then(() => {
        if (r.localParticipant.isMicrophoneEnabled) void syncNoiseCancellation()
      })
      .then(() => setLocalMediaState({ micOn: r.localParticipant.isMicrophoneEnabled }))
      .then(() => {
        huddleRuntime.lastMediaPreferences = {
          ...huddleRuntime.lastMediaPreferences,
          micEnabled: r.localParticipant.isMicrophoneEnabled,
        }
      })
      .catch(() => {
        toast.error('Could not toggle microphone')
      })
      .finally(() => setMediaControlPending('mic', false))
  }, [setLocalMediaState, setMediaControlPending])

  const toggleCam = useCallback(() => {
    if (!huddleRuntime.room || mediaPendingRef.current.cam) return
    const r = huddleRuntime.room
    const next = !r.localParticipant.isCameraEnabled
    setMediaControlPending('cam', true)
    r.localParticipant
      .setCameraEnabled(next)
      .then(() => {
        if (r.localParticipant.isCameraEnabled) void restoreSavedVideoBackgroundPreference()
      })
      .then(() => setLocalMediaState({ camOn: r.localParticipant.isCameraEnabled }))
      .then(() => {
        huddleRuntime.lastMediaPreferences = {
          ...huddleRuntime.lastMediaPreferences,
          camEnabled: r.localParticipant.isCameraEnabled,
        }
      })
      .catch((err) => {
        toast.error(err instanceof Error ? `Camera: ${err.message}` : 'Could not toggle camera')
      })
      .finally(() => setMediaControlPending('cam', false))
  }, [setLocalMediaState, setMediaControlPending])

  const toggleScreenShare = useCallback(() => {
    if (!huddleRuntime.room || mediaPendingRef.current.screen) return
    const r = huddleRuntime.room
    const next = !screenOn
    setMediaControlPending('screen', true)
    r.localParticipant
      .setScreenShareEnabled(next)
      .then(() => setLocalMediaState({ screenOn: next }))
      .catch((err) => {
        if (err instanceof Error && err.name === 'NotAllowedError') return
        toast.error(
          err instanceof Error ? `Screen share: ${err.message}` : 'Could not toggle screen share',
        )
      })
      .finally(() => setMediaControlPending('screen', false))
  }, [screenOn, setLocalMediaState, setMediaControlPending])

  const setMicTemporarily = useCallback(
    (on: boolean) => {
      if (!huddleRuntime.room) return
      huddleRuntime.room.localParticipant
        .setMicrophoneEnabled(
          on,
          on
            ? preferredAudioDeviceConstraint(huddleRuntime.lastMediaPreferences.deviceIds?.mic)
            : undefined,
        )
        .then(() => {
          if (on) void syncNoiseCancellation()
        })
        .then(() => setLocalMediaState({ micOn: on }))
        .catch(() => toast.error('Push-to-talk unavailable'))
    },
    [setLocalMediaState],
  )

  return { mediaPending, toggleMic, toggleCam, toggleScreenShare, setMicTemporarily }
}
