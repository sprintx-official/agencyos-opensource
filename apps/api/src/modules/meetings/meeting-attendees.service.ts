import { prisma } from '../../shared/lib/prisma'
import { USER_SELECT } from '../../shared/lib/prisma-selects'
import { findMeetingForEdit } from './meetings.service'

export async function addAttendeeToMeeting(
  meetingId: string,
  data: { userId?: string; accountContactId?: string; externalName?: string },
  userId?: string,
  role?: string,
): Promise<
  | 'MISSING_IDENTITY'
  | 'MEETING_NOT_FOUND'
  | Awaited<ReturnType<typeof prisma.meetingAttendee.create>>
> {
  if (!data.userId && !data.accountContactId && !data.externalName) return 'MISSING_IDENTITY'
  const meeting =
    userId && role
      ? await findMeetingForEdit(meetingId, userId, role)
      : await prisma.meeting.findFirst({ where: { id: meetingId, deletedAt: null } })
  if (!meeting) return 'MEETING_NOT_FOUND'
  return prisma.meetingAttendee.create({
    data: {
      meetingId,
      userId: data.userId || null,
      accountContactId: data.accountContactId || null,
      externalName: data.externalName || null,
    },
    include: {
      user: { select: USER_SELECT },
      accountContact: { select: { id: true, name: true, email: true } },
    },
  })
}

export async function findAttendee(attendeeId: string, meetingId: string) {
  return prisma.meetingAttendee.findFirst({ where: { id: attendeeId, meetingId } })
}

export async function removeAttendee(attendeeId: string) {
  return prisma.meetingAttendee.delete({ where: { id: attendeeId } })
}
