import { Prisma } from '@prisma/client'
import type {
  CandidateDTO,
  InterviewDTO,
  InterviewStatus,
  QuestionInterviewType,
} from '@agencyos/types'
import { prisma } from '../../shared/lib/prisma'
import { ChecklistError } from '../_shared/checklist'
import {
  candidateInclude,
  interviewInclude,
  sanitizeCandidateForAssignee,
  toCandidateDTO,
  toInterviewDTO,
} from './hiring.dto'
import { getCandidate, listCandidates } from './hiring.service'

export interface Viewer {
  userId: string
  role: string
}

export const isManager = (role: string): boolean => role === 'OWNER' || role === 'HR'

function combineDateTime(date: string, time: string): Date {
  return new Date(`${date}T${time}:00.000Z`)
}

async function assignedCandidateIds(userId: string): Promise<string[]> {
  const rows = await prisma.candidateStageInterviewer.findMany({
    where: { userId },
    select: { candidateId: true },
    distinct: ['candidateId'],
  })
  return rows.map((r: { candidateId: string }) => r.candidateId)
}

export async function isAssignedToCandidate(userId: string, candidateId: string): Promise<boolean> {
  const row = await prisma.candidateStageInterviewer.findFirst({
    where: { userId, candidateId },
    select: { id: true },
  })
  return !!row
}

export async function listCandidatesForViewer(
  filter: { status?: CandidateDTO['status']; jobOpeningId?: string; q?: string },
  viewer: Viewer,
): Promise<CandidateDTO[]> {
  if (isManager(viewer.role)) return listCandidates(filter)

  const ids = await assignedCandidateIds(viewer.userId)
  if (ids.length === 0) return []

  const where: Prisma.CandidateWhereInput = { id: { in: ids } }
  if (filter.status) where.status = filter.status
  if (filter.jobOpeningId) where.appliedJobOpeningId = filter.jobOpeningId
  if (filter.q) {
    where.OR = [
      { name: { contains: filter.q, mode: 'insensitive' } },
      { email: { contains: filter.q, mode: 'insensitive' } },
    ]
  }

  const rows = await prisma.candidate.findMany({
    where,
    include: candidateInclude,
    orderBy: { createdAt: 'desc' },
  })
  const dtos = await Promise.all(rows.map(toCandidateDTO))
  return dtos.map(sanitizeCandidateForAssignee)
}

export async function getCandidateForViewer(id: string, viewer: Viewer): Promise<CandidateDTO> {
  if (isManager(viewer.role)) return getCandidate(id)
  if (!(await isAssignedToCandidate(viewer.userId, id))) {
    throw new ChecklistError('NOT_FOUND', 'Candidate not found')
  }
  return sanitizeCandidateForAssignee(await getCandidate(id))
}

export async function updateInterviewerRemarks(
  id: string,
  viewer: Viewer,
  interviewerRemarks: string | null,
): Promise<CandidateDTO> {
  const existing = await prisma.candidate.findUnique({ where: { id }, select: { id: true } })
  if (!existing) throw new ChecklistError('NOT_FOUND', 'Candidate not found')
  if (!isManager(viewer.role) && !(await isAssignedToCandidate(viewer.userId, id))) {
    throw new ChecklistError('NOT_FOUND', 'Candidate not found')
  }
  await prisma.candidate.update({ where: { id }, data: { interviewerRemarks } })
  return getCandidateForViewer(id, viewer)
}

interface CreateInterviewInput {
  candidateId: string
  interviewerId: string
  type: QuestionInterviewType
  scheduledDate: string
  scheduledTime: string
  durationMinutes?: number
  location?: string | null
  meetingLink?: string | null
  notes?: string | null
}

const ACTIVE_STATUSES: InterviewStatus[] = ['SCHEDULED', 'RESCHEDULED']

async function assertAssignedToStage(
  candidateId: string,
  interviewerId: string,
  stage: QuestionInterviewType,
): Promise<void> {
  const row = await prisma.candidateStageInterviewer.findFirst({
    where: { candidateId, userId: interviewerId, stage },
    select: { id: true },
  })
  if (!row) {
    throw new ChecklistError(
      'VALIDATION',
      `Interviewer is not assigned to this candidate for ${stage}`,
    )
  }
}

async function assertNoOverlap(
  tx: Prisma.TransactionClient,
  interviewerId: string,
  start: Date,
  durationMinutes: number,
  excludeId?: string,
): Promise<void> {
  const end = new Date(start.getTime() + durationMinutes * 60_000)
  const others = await tx.interview.findMany({
    where: {
      interviewerId,
      status: { in: ACTIVE_STATUSES },
      ...(excludeId ? { id: { not: excludeId } } : {}),
    },
    select: { scheduledAt: true, durationMinutes: true },
  })
  for (const o of others) {
    const oStart = o.scheduledAt.getTime()
    const oEnd = oStart + o.durationMinutes * 60_000
    if (start.getTime() < oEnd && oStart < end.getTime()) {
      throw new ChecklistError('CONFLICT', 'Interviewer has an overlapping interview')
    }
  }
}

// Serializable retry (P2034) so conflicting writes can't slip between the overlap check and the write
async function withSerializableRetry<T>(
  fn: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await prisma.$transaction(fn, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      })
    } catch (err) {
      const conflict = err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2034'
      if (!conflict) throw err
    }
  }
  throw new ChecklistError('CONFLICT', 'Interviewer has an overlapping interview')
}

export async function createInterview(
  viewer: Viewer,
  input: CreateInterviewInput,
): Promise<InterviewDTO> {
  const candidate = await prisma.candidate.findUnique({
    where: { id: input.candidateId },
    select: { id: true },
  })
  if (!candidate) throw new ChecklistError('VALIDATION', 'Candidate not found')

  await assertAssignedToStage(input.candidateId, input.interviewerId, input.type)
  const scheduledAt = combineDateTime(input.scheduledDate, input.scheduledTime)
  const durationMinutes = input.durationMinutes ?? 60

  const created = await withSerializableRetry(async (tx) => {
    await assertNoOverlap(tx, input.interviewerId, scheduledAt, durationMinutes)
    return tx.interview.create({
      data: {
        candidateId: input.candidateId,
        interviewerId: input.interviewerId,
        type: input.type,
        scheduledAt,
        durationMinutes,
        location: input.location ?? null,
        meetingLink: input.meetingLink ?? null,
        notes: input.notes ?? null,
        createdById: viewer.userId,
      },
      include: interviewInclude,
    })
  })
  return toInterviewDTO(created)
}

async function loadInterview(id: string) {
  const row = await prisma.interview.findUnique({ where: { id }, include: interviewInclude })
  if (!row) throw new ChecklistError('NOT_FOUND', 'Interview not found')
  return row
}

interface RescheduleInterviewInput {
  scheduledDate: string
  scheduledTime: string
  durationMinutes?: number
  reason?: string | null
}

export async function rescheduleInterview(
  id: string,
  input: RescheduleInterviewInput,
): Promise<InterviewDTO> {
  const existing = await loadInterview(id)
  const scheduledAt = combineDateTime(input.scheduledDate, input.scheduledTime)
  const durationMinutes = input.durationMinutes ?? existing.durationMinutes
  const notes = input.reason
    ? `${existing.notes ? existing.notes + '\n' : ''}Rescheduled: ${input.reason}`
    : existing.notes

  await withSerializableRetry(async (tx) => {
    await assertNoOverlap(tx, existing.interviewerId, scheduledAt, durationMinutes, id)
    await tx.interview.update({
      where: { id },
      data: { scheduledAt, durationMinutes, notes, status: 'RESCHEDULED' },
    })
  })
  return toInterviewDTO(await loadInterview(id))
}

export async function cancelInterview(
  id: string,
  viewer: Viewer,
  reason?: string | null,
): Promise<InterviewDTO> {
  const existing = await loadInterview(id)
  if (!isManager(viewer.role) && existing.interviewerId !== viewer.userId) {
    throw new ChecklistError('NOT_FOUND', 'Interview not found')
  }
  const notes = reason
    ? `${existing.notes ? existing.notes + '\n' : ''}Cancelled: ${reason}`
    : existing.notes
  await prisma.interview.update({ where: { id }, data: { status: 'CANCELLED', notes } })
  return toInterviewDTO(await loadInterview(id))
}

interface UpdateInterviewInput {
  type?: QuestionInterviewType
  interviewerId?: string
  scheduledDate?: string
  scheduledTime?: string
  durationMinutes?: number
  location?: string | null
  meetingLink?: string | null
  notes?: string | null
  feedback?: string | null
  rating?: number | null
  status?: InterviewStatus
}

const ASSIGNEE_FIELDS = new Set(['feedback', 'rating', 'status'])

export async function updateInterview(
  id: string,
  viewer: Viewer,
  input: UpdateInterviewInput,
): Promise<InterviewDTO> {
  const existing = await loadInterview(id)

  if (!isManager(viewer.role)) {
    if (existing.interviewerId !== viewer.userId) {
      throw new ChecklistError('NOT_FOUND', 'Interview not found')
    }
    for (const [key, value] of Object.entries(input)) {
      if (value !== undefined && !ASSIGNEE_FIELDS.has(key)) {
        throw new ChecklistError('VALIDATION', 'Not permitted to edit this field')
      }
    }
    if (input.status && input.status !== 'COMPLETED' && input.status !== 'CANCELLED') {
      throw new ChecklistError('VALIDATION', 'You can only complete or cancel an interview')
    }
  }

  const data: Prisma.InterviewUpdateInput = {}
  const nextType = input.type ?? (existing.type as QuestionInterviewType)
  const nextInterviewer = input.interviewerId ?? existing.interviewerId
  if (input.type !== undefined) data.type = input.type
  if (input.interviewerId !== undefined) {
    data.interviewer = { connect: { id: input.interviewerId } }
  }
  if (input.location !== undefined) data.location = input.location
  if (input.meetingLink !== undefined) data.meetingLink = input.meetingLink
  if (input.notes !== undefined) data.notes = input.notes
  if (input.feedback !== undefined) data.feedback = input.feedback
  if (input.rating !== undefined) data.rating = input.rating
  if (input.status !== undefined) data.status = input.status

  const dateChanged = input.scheduledDate || input.scheduledTime || input.durationMinutes != null
  let scheduledAt = existing.scheduledAt
  let durationMinutes = existing.durationMinutes
  if (dateChanged) {
    scheduledAt = combineDateTime(
      input.scheduledDate ?? existing.scheduledAt.toISOString().slice(0, 10),
      input.scheduledTime ?? existing.scheduledAt.toISOString().slice(11, 16),
    )
    durationMinutes = input.durationMinutes ?? existing.durationMinutes
    data.scheduledAt = scheduledAt
    data.durationMinutes = durationMinutes
  }

  if (isManager(viewer.role) && (input.type !== undefined || input.interviewerId !== undefined)) {
    await assertAssignedToStage(existing.candidateId, nextInterviewer, nextType)
  }
  const needsOverlapCheck =
    isManager(viewer.role) && (dateChanged || input.interviewerId !== undefined)

  const updated = await withSerializableRetry(async (tx) => {
    if (needsOverlapCheck) {
      await assertNoOverlap(tx, nextInterviewer, scheduledAt, durationMinutes, id)
    }
    return tx.interview.update({ where: { id }, data, include: interviewInclude })
  })
  return toInterviewDTO(updated)
}

interface ListInterviewsFilter {
  candidateId?: string
  status?: InterviewStatus
  type?: QuestionInterviewType
  q?: string
}

export async function listInterviews(
  filter: ListInterviewsFilter,
  viewer: Viewer,
): Promise<InterviewDTO[]> {
  const where: Prisma.InterviewWhereInput = {}
  if (!isManager(viewer.role)) where.interviewerId = viewer.userId
  if (filter.candidateId) where.candidateId = filter.candidateId
  if (filter.status) where.status = filter.status
  if (filter.type) where.type = filter.type
  // Never surface interviews whose candidate was deleted (no ghost rows / broken redirects).
  where.candidate = {
    deletedAt: null,
    ...(filter.q ? { name: { contains: filter.q, mode: 'insensitive' } } : {}),
  }

  const rows = await prisma.interview.findMany({
    where,
    include: interviewInclude,
    orderBy: { scheduledAt: 'desc' },
  })
  return rows.map(toInterviewDTO)
}

export async function getInterview(id: string, viewer: Viewer): Promise<InterviewDTO> {
  const row = await loadInterview(id)
  if (!isManager(viewer.role) && row.interviewerId !== viewer.userId) {
    throw new ChecklistError('NOT_FOUND', 'Interview not found')
  }
  return toInterviewDTO(row)
}
