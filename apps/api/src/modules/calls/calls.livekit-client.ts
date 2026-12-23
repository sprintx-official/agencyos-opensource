import { AccessToken, EgressClient, RoomServiceClient, WebhookReceiver } from 'livekit-server-sdk'
import type { EgressInfo } from '@livekit/protocol'
import {
  DataPacket_Kind,
  EncodedFileOutput,
  ParticipantInfo_Kind,
  S3Upload,
  TrackSource,
} from '@livekit/protocol'

const apiKey = process.env.LIVEKIT_API_KEY
const apiSecret = process.env.LIVEKIT_API_SECRET
const livekitUrl = process.env.LIVEKIT_URL

export const isCallsEnabled = Boolean(livekitUrl && apiKey && apiSecret)

function req<T>(value: T | undefined, name: string): T {
  if (!value) throw new Error(`calls module misconfigured: ${name} is required`)
  return value
}

function getRoomService(): RoomServiceClient {
  return new RoomServiceClient(
    req(livekitUrl, 'LIVEKIT_URL'),
    req(apiKey, 'LIVEKIT_API_KEY'),
    req(apiSecret, 'LIVEKIT_API_SECRET'),
  )
}

// LiveKit signs webhooks with the API secret (HMAC key) — there is no separate webhook secret.
export function getWebhookReceiver(): WebhookReceiver {
  return new WebhookReceiver(req(apiKey, 'LIVEKIT_API_KEY'), req(apiSecret, 'LIVEKIT_API_SECRET'))
}

interface MintTokenInput {
  userId: string
  displayName: string
  roomName: string
  isAdmin: boolean
  isHuddleStarter: boolean
  avatarUrl?: string | null
}

export async function mintAccessToken(input: MintTokenInput): Promise<string> {
  const token = new AccessToken(
    req(apiKey, 'LIVEKIT_API_KEY'),
    req(apiSecret, 'LIVEKIT_API_SECRET'),
    {
      identity: input.userId,
      name: input.displayName,
      ttl: 60 * 60,
      metadata: JSON.stringify({
        userId: input.userId,
        avatarUrl: input.avatarUrl ?? null,
        isAdmin: input.isAdmin,
        isHuddleStarter: input.isHuddleStarter,
      }),
    },
  )
  token.addGrant({
    room: input.roomName,
    roomJoin: true,
    canPublish: true,
    canSubscribe: true,
    canPublishData: true,
    roomAdmin: input.isAdmin,
  })
  return token.toJwt()
}

export function getLivekitUrl(): string {
  return req(livekitUrl, 'LIVEKIT_URL')
}

function getEgressClient(): EgressClient {
  return new EgressClient(
    req(livekitUrl, 'LIVEKIT_URL'),
    req(apiKey, 'LIVEKIT_API_KEY'),
    req(apiSecret, 'LIVEKIT_API_SECRET'),
  )
}

export async function startRoomComposite(roomName: string, meetingId: string): Promise<string> {
  const s3 = new S3Upload({
    accessKey: req(process.env.R2_ACCESS_KEY_ID, 'R2_ACCESS_KEY_ID'),
    secret: req(process.env.R2_SECRET_ACCESS_KEY, 'R2_SECRET_ACCESS_KEY'),
    region: 'auto',
    endpoint: req(process.env.R2_ENDPOINT, 'R2_ENDPOINT'),
    bucket: req(process.env.R2_BUCKET_NAME, 'R2_BUCKET_NAME'),
    forcePathStyle: true,
  })
  const output = new EncodedFileOutput({
    filepath: `recordings/${meetingId}.mp4`,
    output: { case: 's3', value: s3 },
  })
  const templateBase = process.env.EGRESS_TEMPLATE_URL
  const info = await getEgressClient().startRoomCompositeEgress(roomName, output, {
    layout: 'speaker',
    ...(templateBase ? { customBaseUrl: templateBase } : {}),
  })
  return info.egressId
}

export async function getEgressInfo(egressId: string): Promise<EgressInfo | null> {
  const items = await getEgressClient().listEgress({ egressId })
  return items[0] ?? null
}

export async function stopEgress(egressId: string): Promise<void> {
  await getEgressClient().stopEgress(egressId)
}

export async function adminMuteParticipant(roomName: string, identity: string): Promise<boolean> {
  const service = getRoomService()
  let participant
  try {
    participant = await service.getParticipant(roomName, identity)
  } catch {
    return false
  }
  const microphone = participant.tracks?.find((track) => track.source === TrackSource.MICROPHONE)
  if (!microphone?.sid) return false
  await service.mutePublishedTrack(roomName, identity, microphone.sid, true)
  return true
}

export async function isParticipantInRoom(roomName: string, identity: string): Promise<boolean> {
  try {
    await getRoomService().getParticipant(roomName, identity)
    return true
  } catch {
    return false
  }
}

export async function removeParticipant(roomName: string, identity: string): Promise<void> {
  await getRoomService().removeParticipant(roomName, identity, {
    revokeTokenTs: BigInt(Math.floor(Date.now() / 1000)),
  })
}

export async function deleteRoom(roomName: string): Promise<void> {
  await getRoomService().deleteRoom(roomName)
}

// LiveKit counts the recording egress in numParticipants too; null means the lookup failed, so callers stay conservative.
export async function countStandardParticipants(roomName: string): Promise<number | null> {
  try {
    const rooms = await getRoomService().listRooms([roomName])
    const room = rooms[0]
    if (!room || room.numParticipants === 0) return 0
    const participants = await getRoomService().listParticipants(roomName)
    return participants.filter((p) => p.kind === ParticipantInfo_Kind.STANDARD).length
  } catch {
    return null
  }
}

export async function sendDataToRoom(roomName: string, data: unknown): Promise<void> {
  const bytes = new TextEncoder().encode(JSON.stringify(data))
  await getRoomService().sendData(roomName, bytes, DataPacket_Kind.RELIABLE, {
    destinationSids: [],
  })
}
