import { useState, useCallback, useRef } from 'react'
import { toast } from 'sonner'
import { extractErrorMessage } from '@/shared/lib/api'
import { useAuthStore } from '@/shared/lib/auth'
import {
  joinHuddle,
  leaveHuddle as apiLeaveHuddle,
  endHuddleForEveryone as apiEndHuddleForEveryone,
  getHuddleRecipients,
  startRecording as apiStartRecording,
  stopRecording as apiStopRecording,
} from '../api/huddle-client'
import { useHuddleStore } from '../store/huddle-store'
import { clearHuddleDisconnectIntentFlags } from '../lib/huddle-reconnect'
import {
  canStopRecordingForUser,
  recordingStateFromSnapshot,
} from '../lib/huddle-recording-snapshot'
import {
  collectParticipants,
  huddleRuntime,
  restoreSavedVideoBackgroundPreference,
  syncNoiseCancellation,
  switchDevice,
} from '../lib/huddle-runtime'
import { useHuddleMediaControls } from './use-huddle-media-controls'
import { useHuddleRoomEvents } from './use-huddle-room-events'
import { confirmJoinedWithoutBlocking } from '../lib/huddle-join-confirmation'
import { createHuddleRoomOptions, preferredAudioDeviceConstraint } from '../lib/device-constraints'

export {
  forceDisconnect,
  getCameraTrack,
  getParticipant,
  getRemoteAudioTracks,
  getRoom,
  getScreenShareIdentity,
  getScreenTrack,
  muteLocalMic,
  switchDevice,
} from '../lib/huddle-runtime'
export { useHuddleLobby } from './use-huddle-lobby'

const LIVEKIT_URL = import.meta.env.VITE_LIVEKIT_URL as string

interface JoinOptions {
  huddleId?: string
  micEnabled?: boolean
  camEnabled?: boolean
  deviceIds?: { mic?: string; speaker?: string; cam?: string }
}

export function useHuddle() {
  const setActive = useHuddleStore((s) => s.setActive)
  const clearActive = useHuddleStore((s) => s.clearActive)
  const setStatus = useHuddleStore((s) => s.setStatus)
  const setParticipants = useHuddleStore((s) => s.setParticipants)
  const active = useHuddleStore((s) => s.active)
  const participants = useHuddleStore((s) => s.participants)
  const recipients = useHuddleStore((s) => s.recipients)
  const recording = useHuddleStore((s) => s.recording)
  const activeSpeakerId = useHuddleStore((s) => s.activeSpeakerId)
  const micOn = useHuddleStore((s) => s.micOn)
  const camOn = useHuddleStore((s) => s.camOn)
  const screenOn = useHuddleStore((s) => s.screenOn)
  const isHuddleStarter = useHuddleStore((s) => s.isHuddleStarter)
  const isAdmin = useHuddleStore((s) => s.isAdmin)
  const authUser = useAuthStore((s) => s.user)
  const setActiveSpeakerId = useHuddleStore((s) => s.setActiveSpeakerId)
  const setLocalMediaState = useHuddleStore((s) => s.setLocalMediaState)
  const setLocalRoleState = useHuddleStore((s) => s.setLocalRoleState)
  const setRecording = useHuddleStore((s) => s.setRecording)
  const [recordingPending, setRecordingPending] = useState(false)
  const recordingPendingRef = useRef(false)

  const setRecordingBusy = useCallback((pending: boolean) => {
    recordingPendingRef.current = pending
    setRecordingPending(pending)
  }, [])

  const { mediaPending, toggleMic, toggleCam, toggleScreenShare, setMicTemporarily } =
    useHuddleMediaControls({ screenOn, setLocalMediaState })

  useHuddleRoomEvents({
    activeHuddleId: active?.huddleId,
    activeStatus: active?.status,
    setActive,
    setActiveSpeakerId,
    setLocalMediaState,
    setLocalRoleState,
    setParticipants,
    setRecording,
    setStatus,
  })

  const join = useCallback(
    async (conversationId: string, opts: JoinOptions = {}) => {
      if (useHuddleStore.getState().active) {
        toast.error('Already in a huddle')
        return false
      }

      const micEnabled = opts.micEnabled ?? false
      const camEnabled = opts.camEnabled ?? false

      try {
        useHuddleStore.getState().clearLobby()
        setActive({ huddleId: '', conversationId, status: 'connecting' })

        const { huddle, token, livekitUrl, recording } = await joinHuddle(
          conversationId,
          opts.huddleId,
        )

        setActive({
          huddleId: huddle.id,
          conversationId,
          meetingId: huddle.meetingId,
          status: 'connecting',
          startedAt: huddle.startedAt,
        })

        const url = livekitUrl || LIVEKIT_URL
        huddleRuntime.lastConnection = {
          huddleId: huddle.id,
          conversationId,
          meetingId: huddle.meetingId,
          livekitUrl: url,
          startedAt: huddle.startedAt,
        }
        huddleRuntime.lastMediaPreferences = {
          micEnabled,
          camEnabled,
          deviceIds: opts.deviceIds
            ? { ...opts.deviceIds }
            : huddleRuntime.lastMediaPreferences.deviceIds,
        }

        const livekit = await import('livekit-client')
        huddleRuntime.lk = livekit
        const r =
          huddleRuntime.room ?? new livekit.Room(createHuddleRoomOptions(opts.deviceIds?.mic))
        huddleRuntime.room = r

        await r.connect(url, token, { autoSubscribe: true })
        await confirmJoinedWithoutBlocking(huddle.id)

        setLocalMediaState({ screenOn: false })
        const ids = opts.deviceIds

        try {
          if (micEnabled)
            await r.localParticipant.setMicrophoneEnabled(
              true,
              preferredAudioDeviceConstraint(ids?.mic),
            )
          if (micEnabled) void syncNoiseCancellation()
          if (camEnabled)
            await r.localParticipant.setCameraEnabled(
              true,
              ids?.cam ? { deviceId: ids.cam } : undefined,
            )
          if (camEnabled) void restoreSavedVideoBackgroundPreference()
        } catch {
          toast.warning('Joined without microphone or camera access')
        }

        setLocalMediaState({
          micOn: r.localParticipant.isMicrophoneEnabled,
          camOn: r.localParticipant.isCameraEnabled,
        })
        huddleRuntime.lastMediaPreferences = {
          ...huddleRuntime.lastMediaPreferences,
          micEnabled: r.localParticipant.isMicrophoneEnabled,
          camEnabled: r.localParticipant.isCameraEnabled,
        }
        const snapshotState = recordingStateFromSnapshot(recording)
        if (
          snapshotState.status !== 'idle' ||
          useHuddleStore.getState().recording.status === 'idle'
        ) {
          setRecording(snapshotState)
        }
        setActive({
          huddleId: huddle.id,
          conversationId,
          meetingId: huddle.meetingId,
          status: 'live',
          startedAt: huddle.startedAt,
        })
        setParticipants(collectParticipants(r))

        void getHuddleRecipients(huddle.id)
          .then((snapshot) => {
            const current = useHuddleStore.getState().recipients
            const merged = snapshot.map((s) => {
              const live = current.find((c) => c.userId === s.userId)
              return live && live.status !== 'RINGING' ? { ...s, status: live.status } : s
            })
            useHuddleStore.getState().setRecipients(merged)
          })
          .catch(() => {})

        if (ids?.speaker) void switchDevice('audiooutput', ids.speaker)
        return true
      } catch (err) {
        huddleRuntime.room?.disconnect()
        huddleRuntime.room = null
        huddleRuntime.lastConnection = null
        clearActive()
        toast.error(extractErrorMessage(err, 'Failed to join huddle'))
        return false
      }
    },
    [setActive, clearActive, setLocalMediaState, setParticipants, setRecording],
  )

  const leave = useCallback(async () => {
    const huddleId = useHuddleStore.getState().active?.huddleId
    huddleRuntime.manualDisconnecting = true
    try {
      if (huddleRuntime.room) {
        try {
          await huddleRuntime.room.disconnect()
        } finally {
          huddleRuntime.room = null
        }
      }
      huddleRuntime.lastConnection = null
      clearActive()
      if (huddleId) {
        apiLeaveHuddle(huddleId).catch(() => {})
      }
    } finally {
      huddleRuntime.manualDisconnecting = false
      if (!useHuddleStore.getState().active) {
        huddleRuntime.room = null
      }
    }
  }, [clearActive])

  const endForEveryone = useCallback(async () => {
    const huddleId = useHuddleStore.getState().active?.huddleId
    if (!huddleId) return
    huddleRuntime.endingForEveryone = true
    huddleRuntime.manualDisconnecting = true
    try {
      await apiEndHuddleForEveryone(huddleId)
    } catch (err) {
      const flags = clearHuddleDisconnectIntentFlags()
      huddleRuntime.endingForEveryone = flags.endingForEveryone
      huddleRuntime.manualDisconnecting = flags.manualDisconnecting
      toast.error(err instanceof Error ? err.message : 'Failed to end huddle')
      return
    }
    try {
      if (huddleRuntime.room) {
        await huddleRuntime.room.disconnect()
        huddleRuntime.room = null
      }
      huddleRuntime.lastConnection = null
      clearActive()
    } finally {
      const flags = clearHuddleDisconnectIntentFlags()
      huddleRuntime.endingForEveryone = flags.endingForEveryone
      huddleRuntime.manualDisconnecting = flags.manualDisconnecting
    }
  }, [clearActive])

  const startRecording = useCallback(async () => {
    const huddleId = useHuddleStore.getState().active?.huddleId
    if (!huddleId || recordingPendingRef.current) return
    setRecordingBusy(true)
    try {
      await apiStartRecording(huddleId)
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to start recording'))
    } finally {
      setRecordingBusy(false)
    }
  }, [setRecordingBusy])

  const stopRecording = useCallback(async () => {
    const huddleId = useHuddleStore.getState().active?.huddleId
    if (!huddleId || recordingPendingRef.current) return
    setRecordingBusy(true)
    try {
      await apiStopRecording(huddleId)
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to stop recording'))
    } finally {
      setRecordingBusy(false)
    }
  }, [setRecordingBusy])

  const canStopRecording =
    recording.status === 'recording' &&
    canStopRecordingForUser({
      userId: authUser?.id,
      role: authUser?.role,
      meetingOwnerId: recording.meetingOwnerId,
      stoppable: recording.stoppable,
    })

  return {
    active,
    status: active?.status ?? null,
    participants,
    recipients,
    activeSpeakerId,
    micOn,
    camOn,
    screenOn,
    isHuddleStarter,
    isAdmin,
    canStopRecording,
    recording,
    mediaPending,
    recordingPending,
    join,
    leave,
    endForEveryone,
    toggleMic,
    toggleCam,
    toggleScreenShare,
    setMicTemporarily,
    switchDevice,
    startRecording,
    stopRecording,
  }
}
