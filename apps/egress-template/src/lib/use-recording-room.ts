import { useEffect, useState } from 'react'
import { Room, RoomEvent, Track, type Participant, type RemoteParticipant } from 'livekit-client'
import { getAccessToken, getLiveKitURL, setRoom, startRecording } from './egress-helper'

export interface RecordingParticipant {
  identity: string
  name: string
  micOn: boolean
  camOn: boolean
}

export interface RecordingRoomState {
  room: Room | null
  participants: RecordingParticipant[]
  activeSpeakerId: string | null
  screenShareIdentity: string | null
  mediaEpoch: number
  error: string | null
}

const FRAME_DECODE_TIMEOUT = 5000

function buildParticipant(p: RemoteParticipant): RecordingParticipant {
  return {
    identity: p.identity,
    name: p.name || p.identity,
    micOn: p.isMicrophoneEnabled,
    camOn: p.isCameraEnabled,
  }
}

function collectParticipants(room: Room): RecordingParticipant[] {
  return Array.from(room.remoteParticipants.values()).map(buildParticipant)
}

function findScreenShareIdentity(room: Room): string | null {
  for (const p of room.remoteParticipants.values()) {
    const pub = p.getTrackPublication(Track.Source.ScreenShare)
    if (pub?.track) return p.identity
  }
  return null
}

export function getCameraTrack(room: Room | null, identity: string): Track | null {
  if (!room) return null
  const p = room.remoteParticipants.get(identity)
  return p?.getTrackPublication(Track.Source.Camera)?.track ?? null
}

export function getScreenTrack(room: Room | null, identity: string): Track | null {
  if (!room) return null
  const p = room.remoteParticipants.get(identity)
  return p?.getTrackPublication(Track.Source.ScreenShare)?.track ?? null
}

export function getRemoteAudioTracks(room: Room | null): Track[] {
  if (!room) return []
  const out: Track[] = []
  for (const p of room.remoteParticipants.values()) {
    for (const pub of p.trackPublications.values()) {
      if (pub.kind === Track.Kind.Audio && pub.track) out.push(pub.track)
    }
  }
  return out
}

export function useRecordingRoom(): RecordingRoomState {
  const [room, setRoomState] = useState<Room | null>(null)
  const [participants, setParticipants] = useState<RecordingParticipant[]>([])
  const [activeSpeakerId, setActiveSpeakerId] = useState<string | null>(null)
  const [screenShareIdentity, setScreenShareIdentity] = useState<string | null>(null)
  const [mediaEpoch, setMediaEpoch] = useState(0)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const r = new Room({ adaptiveStream: false, dynacast: false })
    let cancelled = false
    let startInterval: ReturnType<typeof setInterval> | undefined

    function refresh() {
      setParticipants(collectParticipants(r))
      setScreenShareIdentity(findScreenShareIdentity(r))
    }

    function onTracksChanged() {
      refresh()
      setMediaEpoch((e) => e + 1)
    }

    function onActiveSpeakersChanged(speakers: Participant[]) {
      setActiveSpeakerId(speakers[0]?.identity ?? null)
    }

    r.on(RoomEvent.ParticipantConnected, refresh)
    r.on(RoomEvent.ParticipantDisconnected, refresh)
    r.on(RoomEvent.TrackMuted, refresh)
    r.on(RoomEvent.TrackUnmuted, refresh)
    r.on(RoomEvent.TrackSubscribed, onTracksChanged)
    r.on(RoomEvent.TrackUnsubscribed, onTracksChanged)
    r.on(RoomEvent.ActiveSpeakersChanged, onActiveSpeakersChanged)

    function waitForFramesThenStart() {
      const startTime = Date.now()
      startInterval = setInterval(async () => {
        let hasVideoTracks = false
        let hasSubscribedTracks = false
        let hasDecodedFrames = false
        for (const p of r.remoteParticipants.values()) {
          for (const pub of p.trackPublications.values()) {
            if (pub.isSubscribed) hasSubscribedTracks = true
            if (pub.kind === Track.Kind.Video && pub.videoTrack) {
              hasVideoTracks = true
              const stats = await pub.videoTrack.getRTCStatsReport()
              if (stats) {
                hasDecodedFrames = Array.from(stats).some(
                  (item) => item[1].type === 'inbound-rtp' && item[1].framesDecoded > 0,
                )
              }
            }
          }
        }
        const delta = Date.now() - startTime
        let shouldStart = false
        if (hasDecodedFrames) shouldStart = true
        else if (!hasVideoTracks && hasSubscribedTracks && delta > 500) shouldStart = true
        // Fall back to starting anyway: an all-muted room (no published tracks) must still
        // record, otherwise the egress times out with "Start signal not received".
        else if (delta > FRAME_DECODE_TIMEOUT) shouldStart = true
        if (shouldStart) {
          startRecording()
          if (startInterval) clearInterval(startInterval)
        }
      }, 100)
    }

    let connectUrl: string
    let connectToken: string
    try {
      connectUrl = getLiveKitURL()
      connectToken = getAccessToken()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Missing url/token query params')
      void r.disconnect()
      return
    }

    r.connect(connectUrl, connectToken, { autoSubscribe: true })
      .then(() => {
        if (cancelled) return
        setRoom(r)
        setRoomState(r)
        refresh()
        waitForFramesThenStart()
      })
      .catch((err) => {
        if (cancelled) return
        setError(err instanceof Error ? err.message : 'Failed to connect')
      })

    return () => {
      cancelled = true
      if (startInterval) clearInterval(startInterval)
      r.off(RoomEvent.ParticipantConnected, refresh)
      r.off(RoomEvent.ParticipantDisconnected, refresh)
      r.off(RoomEvent.TrackMuted, refresh)
      r.off(RoomEvent.TrackUnmuted, refresh)
      r.off(RoomEvent.TrackSubscribed, onTracksChanged)
      r.off(RoomEvent.TrackUnsubscribed, onTracksChanged)
      r.off(RoomEvent.ActiveSpeakersChanged, onActiveSpeakersChanged)
      void r.disconnect()
    }
  }, [])

  return { room, participants, activeSpeakerId, screenShareIdentity, mediaEpoch, error }
}
