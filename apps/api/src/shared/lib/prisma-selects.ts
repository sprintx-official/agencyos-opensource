import type { Prisma } from '@prisma/client'
import type { UserPublic, UserSummary } from '@agencyos/types'

export const USER_SELECT = {
  id: true,
  firstName: true,
  lastName: true,
  avatarUrl: true,
  email: true,
} satisfies Prisma.UserSelect

export const USER_PUBLIC_SELECT = {
  id: true,
  firstName: true,
  lastName: true,
  avatarUrl: true,
} satisfies Prisma.UserSelect

export const USER_SUMMARY_SELECT = {
  id: true,
  firstName: true,
  lastName: true,
  avatarUrl: true,
  role: true,
  status: true,
  teamLeadId: true,
  shift: {
    select: {
      id: true,
      name: true,
      startTime: true,
      endTime: true,
    },
  },
} satisfies Prisma.UserSelect

export const QUOTED_MESSAGE_SELECT = {
  id: true,
  content: true,
  senderId: true,
  senderType: true,
  externalSenderName: true,
  messageType: true,
  sentAt: true,
  deletedAt: true,
  metadata: true,
  sender: { select: USER_PUBLIC_SELECT },
} satisfies Prisma.MessageSelect

// Type-level bridges: if Prisma schema or wire types drift, these assertions break the build.
type _UserPublicSelectRow = Prisma.UserGetPayload<{ select: typeof USER_PUBLIC_SELECT }>
type _UserSummarySelectRow = Prisma.UserGetPayload<{ select: typeof USER_SUMMARY_SELECT }>

type _AssertUserPublic = _UserPublicSelectRow extends UserPublic ? true : never

type _AssertUserSummary = _UserSummarySelectRow extends UserSummary ? true : never
