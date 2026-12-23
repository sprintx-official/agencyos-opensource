import { EgressStatus } from '@livekit/protocol'
import { vi } from 'vitest'
import { prisma } from '../../shared/lib/prisma'
import { checkConversationAccess } from '../../shared/lib/conversation-access'
import { getConversationTeamMemberIds } from '../../shared/socket/conversation-broadcast'
import { isParticipantInRoom } from './calls.livekit-client'
import { openHuddleSession } from './calls.service'

export const RECORDING_ATTACHMENT = {
  id: 'attachment-1',
  storageKey: 'recordings/meeting-1.mp4',
  mimeType: 'video/mp4',
  fileName: 'meeting-1.mp4',
  fileSize: 10,
}

export function startHuddle(overrides: Record<string, unknown> = {}) {
  return {
    id: 'huddle-1',
    conversationId: 'conversation-1',
    startedById: 'user-1',
    status: 'ACTIVE',
    livekitRoom: 'room-1',
    meetingId: null,
    recordingEgressId: null,
    conversation: {
      id: 'conversation-1',
      title: 'General',
      projectId: 'project-1',
      accountId: null,
    },
    ...overrides,
  }
}

export function finalizeHuddle(overrides: Record<string, unknown> = {}) {
  return {
    id: 'huddle-1',
    meetingId: 'meeting-1',
    startedById: 'user-1',
    conversation: {
      id: 'conversation-1',
      projectId: 'project-1',
      accountId: null,
      type: 'DIRECT',
      members: [],
      project: null,
    },
    ...overrides,
  }
}

export function stopHuddle(overrides: Record<string, unknown> = {}) {
  return {
    id: 'huddle-1',
    conversationId: 'conversation-1',
    startedById: 'starter-1',
    recordingEgressId: 'egress-1',
    ...overrides,
  }
}

export function completeEgress(overrides: Record<string, unknown> = {}) {
  return {
    egressId: 'egress-1',
    status: EgressStatus.EGRESS_COMPLETE,
    fileResults: [{ filename: 'meeting-1.mp4', size: 10n, duration: 1_000_000_000n }],
    ...overrides,
  }
}

export function mockFinalizeReadyDeps(): void {
  vi.mocked(prisma.meeting.findFirst).mockResolvedValue({ recordingStorageKey: null } as never)
  vi.mocked(prisma.meeting.updateMany).mockResolvedValue({ count: 1 } as never)
  vi.mocked(prisma.attachment.create).mockResolvedValue(RECORDING_ATTACHMENT as never)
  vi.mocked(prisma.huddle.update).mockResolvedValue({} as never)
  vi.mocked(prisma.message.findFirst).mockResolvedValue(null as never)
}

export function applyRecordingMockDefaults(): void {
  vi.mocked(prisma.$transaction).mockImplementation(async (callback: unknown) => {
    const run = callback as (tx: typeof prisma) => unknown
    return run(prisma) as never
  })
  vi.mocked(prisma.huddle.updateMany).mockResolvedValue({ count: 1 } as never)
  vi.mocked(prisma.huddleSession.findMany).mockResolvedValue([] as never)
  vi.mocked(prisma.meeting.findFirst).mockResolvedValue({ recordingStorageKey: null } as never)
  vi.mocked(prisma.meeting.updateMany).mockResolvedValue({ count: 1 } as never)
  vi.mocked(prisma.meetingAttendee.deleteMany).mockResolvedValue({ count: 0 } as never)
  vi.mocked(prisma.meetingAttendee.createMany).mockResolvedValue({ count: 0 } as never)
  vi.mocked(prisma.attachment.findFirst).mockResolvedValue(null as never)
  vi.mocked(getConversationTeamMemberIds).mockResolvedValue([] as never)
  vi.mocked(isParticipantInRoom).mockResolvedValue(false)
  vi.mocked(openHuddleSession).mockResolvedValue(true)
  vi.mocked(checkConversationAccess).mockResolvedValue({
    ok: true,
    conversation: {
      id: 'conversation-1',
      type: 'DIRECT',
      projectId: null,
      accountId: null,
      deletedAt: null,
    },
  } as never)
}

export function mockRecordingMessage(message: Record<string, unknown>): void {
  vi.mocked(prisma.message.findFirst).mockResolvedValue(message as never)
  vi.mocked(prisma.message.findUnique).mockResolvedValue(message as never)
}
