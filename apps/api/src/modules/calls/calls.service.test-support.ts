import { vi } from 'vitest'
import { prisma } from '../../shared/lib/prisma'
import { checkConversationAccess } from '../../shared/lib/conversation-access'
import { ringConversationMembers } from '../../shared/socket/call-broadcast'
import { getConversationTeamMemberIds } from '../../shared/socket/conversation-broadcast'
import {
  countStandardParticipants,
  deleteRoom,
  mintAccessToken,
  stopEgress,
} from './calls.livekit-client'
import { markRecipientJoined } from './calls.incoming.service'
import { ensureHuddleStartedMessage, markHuddleStartedMessageEnded } from './calls.huddle-state'

const mocks = vi.hoisted(() => ({
  huddleCreate: vi.fn(),
  txExecuteRawUnsafe: vi.fn(),
  txFindFirst: vi.fn(),
  txHuddleFindUnique: vi.fn(),
  txHuddleSessionCreate: vi.fn(),
  txHuddleSessionFindFirst: vi.fn(),
  txHuddleSessionCount: vi.fn(),
  txHuddleUpdateMany: vi.fn(),
  txHuddleSessionUpdateMany: vi.fn(),
  txHuddleRecipientFindUnique: vi.fn(),
  txHuddleRecipientUpdateMany: vi.fn(),
  txHuddleRecipientFindMany: vi.fn(),
  txMeetingUpdateMany: vi.fn(),
  txMeetingCreate: vi.fn(),
  txConversationFindUniqueOrThrow: vi.fn(),
}))
export { mocks }

vi.mock('../../shared/lib/prisma', () => ({
  prisma: {
    $transaction: vi.fn(async (fn) =>
      fn({
        $executeRawUnsafe: mocks.txExecuteRawUnsafe,
        huddle: {
          findFirst: mocks.txFindFirst,
          findUnique: mocks.txHuddleFindUnique,
          create: mocks.huddleCreate,
          updateMany: mocks.txHuddleUpdateMany,
        },
        huddleSession: {
          create: mocks.txHuddleSessionCreate,
          findFirst: mocks.txHuddleSessionFindFirst,
          count: mocks.txHuddleSessionCount,
          updateMany: mocks.txHuddleSessionUpdateMany,
        },
        huddleRecipient: {
          findUnique: mocks.txHuddleRecipientFindUnique,
          findMany: mocks.txHuddleRecipientFindMany,
          updateMany: mocks.txHuddleRecipientUpdateMany,
        },
        meeting: {
          create: mocks.txMeetingCreate,
          updateMany: mocks.txMeetingUpdateMany,
        },
        conversation: {
          findUniqueOrThrow: mocks.txConversationFindUniqueOrThrow,
        },
      }),
    ),
    huddle: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      findFirstOrThrow: vi.fn(),
      create: mocks.huddleCreate,
      update: vi.fn(),
    },
    huddleRecipient: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
    },
    huddleSession: {
      create: vi.fn(),
      findFirst: vi.fn(),
      findMany: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    user: {
      findUnique: vi.fn(),
      findUniqueOrThrow: vi.fn(),
      findMany: vi.fn(),
    },
    message: {
      findFirst: vi.fn(),
    },
    conversation: {
      findUnique: vi.fn(),
      findUniqueOrThrow: vi.fn(),
    },
  },
}))

vi.mock('../../shared/lib/conversation-access', () => ({
  checkConversationAccess: vi.fn(),
}))

vi.mock('./calls.livekit-client', () => ({
  getLivekitUrl: vi.fn(() => 'wss://livekit.test'),
  mintAccessToken: vi.fn(),
  stopEgress: vi.fn(),
  deleteRoom: vi.fn(),
  countStandardParticipants: vi.fn(),
}))

vi.mock('./calls.incoming.service', () => ({
  markRecipientJoined: vi.fn(),
}))

vi.mock('../../shared/lib/logger', () => ({
  logger: {
    debug: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
  },
}))

vi.mock('../../shared/lib/avatar', () => ({
  signAllAvatars: vi.fn(async (value) => value),
  signAvatarUrl: vi.fn(async (value) => value),
}))

vi.mock('../../shared/socket/index', () => ({
  getIO: () => ({ to: () => ({ emit: vi.fn() }) }),
}))

vi.mock('../../shared/socket/call-broadcast', () => ({
  ringConversationMembers: vi.fn(),
  cancelRing: vi.fn(),
}))

vi.mock('../../shared/socket/conversation-broadcast', () => ({
  getConversationTeamMemberIds: vi.fn(),
}))

vi.mock('../../shared/socket/conversation-message-shared', () => ({
  MESSAGE_INCLUDE: {},
}))

vi.mock('../notifications/notification-dispatcher', () => ({
  dispatch: vi.fn(),
}))

vi.mock('./calls.missed-notify', () => ({ notifyMissedCall: vi.fn() }))

vi.mock('./calls.huddle-state', () => ({
  ensureHuddleStartedMessage: vi.fn(),
  markHuddleStartedMessageEnded: vi.fn(),
}))

vi.mock('../chat-sync/seq', () => ({
  nextSeq: vi.fn(),
}))

vi.mock('../../shared/socket/conversation-message-create', () => ({
  toSeqNumber: vi.fn((value) => Number(value)),
}))

export const huddleCreateMock = mocks.huddleCreate
export const huddleFindFirstMock = vi.mocked(prisma.huddle.findFirst)
export const messageFindFirstMock = vi.mocked(prisma.message.findFirst)
export const huddleSessionCreateMock = vi.mocked(prisma.huddleSession.create)
export const huddleSessionFindFirstMock = vi.mocked(prisma.huddleSession.findFirst)
export const huddleSessionUpdateManyMock = vi.mocked(prisma.huddleSession.updateMany)

export async function waitForSideEffects(assertion: () => void): Promise<void> {
  let lastError: unknown
  for (let i = 0; i < 10; i += 1) {
    try {
      assertion()
      return
    } catch (err) {
      lastError = err
      await new Promise((resolve) => setTimeout(resolve, 0))
    }
  }
  throw lastError
}

export function applyDefaultMocks(): void {
  vi.mocked(checkConversationAccess).mockResolvedValue({
    ok: true,
    conversation: {
      id: 'conversation-1',
      type: 'DIRECT',
      projectId: null,
      accountId: null,
      deletedAt: null,
    },
  })
  vi.mocked(prisma.user.findUniqueOrThrow).mockResolvedValue({
    id: 'user-1',
    firstName: 'Ada',
    lastName: 'Lovelace',
    avatarUrl: null,
    role: 'OWNER',
  })
  vi.mocked(prisma.conversation.findUniqueOrThrow).mockResolvedValue({
    id: 'conversation-1',
    title: 'General',
    projectId: null,
    accountId: null,
    type: 'DIRECT',
    deletedAt: null,
    project: null,
  })
  vi.mocked(mintAccessToken).mockResolvedValue('token-1')
  vi.mocked(stopEgress).mockResolvedValue(undefined)
  vi.mocked(deleteRoom).mockResolvedValue(undefined)
  vi.mocked(countStandardParticipants).mockResolvedValue(null)
  vi.mocked(markRecipientJoined).mockResolvedValue(undefined)
  vi.mocked(ringConversationMembers).mockResolvedValue(1)
  vi.mocked(ensureHuddleStartedMessage).mockResolvedValue({
    created: false,
    message: { id: 'message-1' } as never,
  })
  vi.mocked(markHuddleStartedMessageEnded).mockResolvedValue(undefined)
  mocks.txHuddleUpdateMany.mockResolvedValue({ count: 1 })
  mocks.txHuddleFindUnique.mockResolvedValue({ status: 'ACTIVE' })
  mocks.txHuddleSessionCreate.mockResolvedValue({
    id: 'session-1',
    huddleId: 'huddle-1',
    userId: 'user-1',
    joinedAt: new Date(),
    leftAt: null,
  })
  mocks.txHuddleSessionFindFirst.mockResolvedValue(null)
  mocks.txHuddleSessionCount.mockResolvedValue(0)
  mocks.txHuddleSessionUpdateMany.mockResolvedValue({ count: 0 })
  mocks.txHuddleRecipientUpdateMany.mockResolvedValue({ count: 0 })
  mocks.txHuddleRecipientFindMany.mockResolvedValue([])
  vi.mocked(prisma.huddleRecipient.findMany).mockResolvedValue([])
  mocks.txMeetingUpdateMany.mockResolvedValue({ count: 0 })
  mocks.txMeetingCreate.mockResolvedValue({ id: 'meeting-1' })
  mocks.txConversationFindUniqueOrThrow.mockResolvedValue({
    recordHuddlesByDefault: false,
  })
  vi.mocked(prisma.huddleRecipient.findUnique).mockResolvedValue(null)
  vi.mocked(prisma.message.findFirst).mockResolvedValue(null)
  vi.mocked(prisma.huddleSession.findMany).mockResolvedValue([])
  vi.mocked(prisma.user.findMany).mockResolvedValue([])
  vi.mocked(getConversationTeamMemberIds).mockResolvedValue(['user-1'])
}
