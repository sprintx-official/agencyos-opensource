import { TrackSource } from '@livekit/protocol'
import { afterEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  getParticipant: vi.fn(),
  mutePublishedTrack: vi.fn(),
  removeParticipant: vi.fn(),
  updateParticipant: vi.fn(),
}))

vi.mock('livekit-server-sdk', () => ({
  AccessToken: vi.fn(function AccessToken() {
    return {
      addGrant: vi.fn(),
      toJwt: vi.fn(() => 'token'),
    }
  }),
  EgressClient: vi.fn(),
  WebhookReceiver: vi.fn(),
  RoomServiceClient: vi.fn(function RoomServiceClient() {
    return {
      getParticipant: mocks.getParticipant,
      mutePublishedTrack: mocks.mutePublishedTrack,
      removeParticipant: mocks.removeParticipant,
      updateParticipant: mocks.updateParticipant,
    }
  }),
}))

describe('calls LiveKit client', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllEnvs()
    vi.resetModules()
    vi.resetAllMocks()
  })

  it('force-mutes only the participant microphone track', async () => {
    vi.stubEnv('LIVEKIT_URL', 'https://livekit.example.test')
    vi.stubEnv('LIVEKIT_API_KEY', 'key')
    vi.stubEnv('LIVEKIT_API_SECRET', 'secret')
    mocks.getParticipant.mockResolvedValue({
      tracks: [
        { sid: 'camera-track', source: TrackSource.CAMERA },
        { sid: 'microphone-track', source: TrackSource.MICROPHONE },
      ],
    })

    const { adminMuteParticipant } = await import('./calls.livekit-client')

    const muted = await adminMuteParticipant('room-1', 'user-1')

    expect(muted).toBe(true)
    expect(mocks.mutePublishedTrack).toHaveBeenCalledWith(
      'room-1',
      'user-1',
      'microphone-track',
      true,
    )
    expect(mocks.updateParticipant).not.toHaveBeenCalled()
  })

  it('reports when a force-mute request has no microphone track to mute', async () => {
    vi.stubEnv('LIVEKIT_URL', 'https://livekit.example.test')
    vi.stubEnv('LIVEKIT_API_KEY', 'key')
    vi.stubEnv('LIVEKIT_API_SECRET', 'secret')
    mocks.getParticipant.mockResolvedValue({
      tracks: [{ sid: 'camera-track', source: TrackSource.CAMERA }],
    })

    const { adminMuteParticipant } = await import('./calls.livekit-client')

    const muted = await adminMuteParticipant('room-1', 'user-1')

    expect(muted).toBe(false)
    expect(mocks.mutePublishedTrack).not.toHaveBeenCalled()
  })

  it('reports whether a participant is present in a room', async () => {
    vi.stubEnv('LIVEKIT_URL', 'https://livekit.example.test')
    vi.stubEnv('LIVEKIT_API_KEY', 'key')
    vi.stubEnv('LIVEKIT_API_SECRET', 'secret')
    mocks.getParticipant.mockResolvedValue({ identity: 'user-1' })

    const { isParticipantInRoom } = await import('./calls.livekit-client')

    await expect(isParticipantInRoom('room-1', 'user-1')).resolves.toBe(true)
    expect(mocks.getParticipant).toHaveBeenCalledWith('room-1', 'user-1')
  })

  it('treats missing LiveKit participants as not present', async () => {
    vi.stubEnv('LIVEKIT_URL', 'https://livekit.example.test')
    vi.stubEnv('LIVEKIT_API_KEY', 'key')
    vi.stubEnv('LIVEKIT_API_SECRET', 'secret')
    mocks.getParticipant.mockRejectedValue(new Error('not found'))

    const { isParticipantInRoom } = await import('./calls.livekit-client')

    await expect(isParticipantInRoom('room-1', 'user-1')).resolves.toBe(false)
  })

  it('revokes existing participant tokens when removing someone from a room', async () => {
    vi.stubEnv('LIVEKIT_URL', 'https://livekit.example.test')
    vi.stubEnv('LIVEKIT_API_KEY', 'key')
    vi.stubEnv('LIVEKIT_API_SECRET', 'secret')
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-06-15T09:05:30.000Z'))

    const { removeParticipant } = await import('./calls.livekit-client')

    await removeParticipant('room-1', 'user-1')

    expect(mocks.removeParticipant).toHaveBeenCalledWith('room-1', 'user-1', {
      revokeTokenTs: 1781514330n,
    })
  })
})
