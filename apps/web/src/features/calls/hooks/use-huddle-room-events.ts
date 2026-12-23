import type { Participant } from 'livekit-client'
import { useEffect } from 'react'
import { toast } from 'sonner'
import type { HuddleRecipientUpdateData } from '@agencyos/types'
import { extractErrorMessage } from '@/shared/lib/api'
import { refreshHuddleToken } from '../api/huddle-client'
import { HUDDLE_ROOM_DELETED_REASON, shouldRecoverHuddleDisconnect } from '../lib/huddle-reconnect'
import { recordingStateFromSnapshot } from '../lib/huddle-recording-snapshot'
import { subscribeHuddleRoomEvents } from '../lib/huddle-room-subscription'
import {
  collectParticipants,
  getLocalMetadata,
  huddleRuntime,
  restoreSavedVideoBackgroundPreference,
  syncNoiseCancellation,
  switchDevice,
} from '../lib/huddle-runtime'
import { confirmJoinedWithoutBlocking } from '../lib/huddle-join-confirmation'
import { createHuddleRoomOptions, preferredAudioDeviceConstraint } from '../lib/device-constraints'
import {
  useHuddleStore,
  type HuddleParticipant,
  type HuddleStatus,
  type RecordingState,
} from '../store/huddle-store'

const LIVEKIT_URL = import.meta.env.VITE_LIVEKIT_URL as string

interface ActiveHuddleUpdate {
  huddleId: string
  conversationId: string
  meetingId?: string | null
  status: HuddleStatus
  startedAt?: string
}

interface RoomEventsOptions {
  activeHuddleId?: string
  activeStatus?: HuddleStatus
  setActive: (active: ActiveHuddleUpdate) => void
  setActiveSpeakerId: (id: string | null) => void
  setLocalMediaState: (
    state: Partial<{ micOn: boolean; camOn: boolean; screenOn: boolean }>,
  ) => void
  setLocalRoleState: (state: Partial<{ isHuddleStarter: boolean; isAdmin: boolean }>) => void
  setParticipants: (participants: HuddleParticipant[]) => void
  setRecording: (partial: Partial<RecordingState>) => void
  setStatus: (status: HuddleStatus) => void
}

export function useHuddleRoomEvents({
  activeHuddleId,
  activeStatus,
  setActive,
  setActiveSpeakerId,
  setLocalMediaState,
  setLocalRoleState,
  setParticipants,
  setRecording,
  setStatus,
}: RoomEventsOptions) {
  useEffect(() => {
    if (!huddleRuntime.room || !huddleRuntime.lk) return

    const { RoomEvent, Track } = huddleRuntime.lk
    const subscribedRoom = huddleRuntime.room

    function onParticipantsChanged() {
      if (huddleRuntime.room !== subscribedRoom) return
      setParticipants(collectParticipants(subscribedRoom))
      const screenTrack = subscribedRoom.localParticipant.getTrackPublication(
        Track.Source.ScreenShare,
      )
      setLocalMediaState({
        micOn: subscribedRoom.localParticipant.isMicrophoneEnabled,
        camOn: subscribedRoom.localParticipant.isCameraEnabled,
        screenOn: !!screenTrack?.isSubscribed || !!screenTrack?.track,
      })
    }

    function onTracksChanged() {
      onParticipantsChanged()
      useHuddleStore.getState().bumpMediaEpoch()
    }

    function onActiveSpeakersChanged(speakers: Participant[]) {
      setActiveSpeakerId(speakers[0]?.identity ?? null)
    }

    async function recoverAfterDisconnect(reason?: number) {
      const snapshot = huddleRuntime.lastConnection
      const currentActive = useHuddleStore.getState().active
      const canRecover = shouldRecoverHuddleDisconnect({
        huddleId: currentActive?.huddleId,
        status: currentActive?.status,
        reason,
        endingForEveryone: huddleRuntime.endingForEveryone,
        manualDisconnecting: huddleRuntime.manualDisconnecting,
      })

      if (!canRecover || !snapshot || snapshot.huddleId !== currentActive?.huddleId) {
        if (
          reason === HUDDLE_ROOM_DELETED_REASON &&
          !huddleRuntime.endingForEveryone &&
          !huddleRuntime.manualDisconnecting
        ) {
          useHuddleStore.getState().setEndedByHost(true)
        }
        if (!huddleRuntime.manualDisconnecting) setStatus('ended')
        return
      }

      if (huddleRuntime.recoveringConnection) {
        setStatus('reconnecting')
        return
      }

      huddleRuntime.recoveringConnection = true
      setStatus('reconnecting')

      try {
        const livekit = huddleRuntime.lk ?? (await import('livekit-client'))
        huddleRuntime.lk = livekit
        const { token, livekitUrl, recording } = await refreshHuddleToken(snapshot.huddleId)
        if (useHuddleStore.getState().active?.huddleId !== snapshot.huddleId) return

        const ids = huddleRuntime.lastMediaPreferences.deviceIds
        const nextRoom = new livekit.Room(createHuddleRoomOptions(ids?.mic))
        huddleRuntime.room = nextRoom
        const url = livekitUrl || snapshot.livekitUrl || LIVEKIT_URL
        await nextRoom.connect(url, token, { autoSubscribe: true })
        await confirmJoinedWithoutBlocking(snapshot.huddleId)

        if (useHuddleStore.getState().active?.huddleId !== snapshot.huddleId) {
          await nextRoom.disconnect()
          if (huddleRuntime.room === nextRoom) huddleRuntime.room = null
          return
        }

        try {
          if (huddleRuntime.lastMediaPreferences.micEnabled) {
            await nextRoom.localParticipant.setMicrophoneEnabled(
              true,
              preferredAudioDeviceConstraint(ids?.mic),
            )
            void syncNoiseCancellation()
          }
          if (huddleRuntime.lastMediaPreferences.camEnabled) {
            await nextRoom.localParticipant.setCameraEnabled(
              true,
              ids?.cam ? { deviceId: ids.cam } : undefined,
            )
            void restoreSavedVideoBackgroundPreference()
          }
        } catch {
          toast.warning('Reconnected without microphone or camera access')
        }

        if (ids?.speaker) void switchDevice('audiooutput', ids.speaker)

        huddleRuntime.lastMediaPreferences = {
          ...huddleRuntime.lastMediaPreferences,
          micEnabled: nextRoom.localParticipant.isMicrophoneEnabled,
          camEnabled: nextRoom.localParticipant.isCameraEnabled,
        }
        setRecording(recordingStateFromSnapshot(recording))
        setLocalMediaState({
          screenOn: false,
          micOn: nextRoom.localParticipant.isMicrophoneEnabled,
          camOn: nextRoom.localParticipant.isCameraEnabled,
        })
        setActive({
          huddleId: snapshot.huddleId,
          conversationId: snapshot.conversationId,
          meetingId: snapshot.meetingId,
          status: 'live',
          startedAt: snapshot.startedAt,
        })
        setParticipants(collectParticipants(nextRoom))
      } catch (err) {
        if (huddleRuntime.room !== subscribedRoom) {
          await huddleRuntime.room?.disconnect().catch(() => {})
        }
        huddleRuntime.room = null
        setStatus('ended')
        toast.error(extractErrorMessage(err, 'Call connection lost. Rejoin from the conversation.'))
      } finally {
        huddleRuntime.recoveringConnection = false
      }
    }

    function onDisconnected(reason?: number) {
      if (
        reason === HUDDLE_ROOM_DELETED_REASON &&
        !huddleRuntime.endingForEveryone &&
        !huddleRuntime.manualDisconnecting
      ) {
        useHuddleStore.getState().setEndedByHost(true)
      }
      void recoverAfterDisconnect(reason)
    }

    function onReconnecting() {
      setStatus('reconnecting')
    }

    function onReconnected() {
      setStatus('live')
    }

    function onLocalMetadataChanged() {
      const meta = getLocalMetadata()
      setLocalRoleState({
        isHuddleStarter: !!meta.isHuddleStarter,
        isAdmin: !!meta.isAdmin,
      })
    }

    function onDataReceived(payload: Uint8Array) {
      try {
        const msg = JSON.parse(new TextDecoder().decode(payload)) as HuddleRecipientUpdateData
        if (msg?.type === 'recipient:update' && msg.userId && msg.status) {
          useHuddleStore.getState().updateRecipientStatus(msg.userId, msg.status)
        }
      } catch {
        void 0
      }
    }

    const release = subscribeHuddleRoomEvents(subscribedRoom, [
      { event: RoomEvent.ParticipantConnected, handler: onParticipantsChanged },
      { event: RoomEvent.ParticipantDisconnected, handler: onParticipantsChanged },
      { event: RoomEvent.TrackMuted, handler: onParticipantsChanged },
      { event: RoomEvent.TrackUnmuted, handler: onParticipantsChanged },
      { event: RoomEvent.ActiveSpeakersChanged, handler: onActiveSpeakersChanged },
      { event: RoomEvent.Disconnected, handler: onDisconnected },
      { event: RoomEvent.Reconnecting, handler: onReconnecting },
      { event: RoomEvent.Reconnected, handler: onReconnected },
      { event: RoomEvent.TrackSubscribed, handler: onTracksChanged },
      { event: RoomEvent.TrackUnsubscribed, handler: onTracksChanged },
      { event: RoomEvent.LocalTrackPublished, handler: onTracksChanged },
      { event: RoomEvent.LocalTrackUnpublished, handler: onTracksChanged },
      { event: RoomEvent.ParticipantMetadataChanged, handler: onLocalMetadataChanged },
      { event: RoomEvent.DataReceived, handler: onDataReceived },
    ])

    onParticipantsChanged()
    onLocalMetadataChanged()

    return release
  }, [
    activeHuddleId,
    activeStatus,
    setActive,
    setActiveSpeakerId,
    setLocalMediaState,
    setLocalRoleState,
    setParticipants,
    setRecording,
    setStatus,
  ])
}
