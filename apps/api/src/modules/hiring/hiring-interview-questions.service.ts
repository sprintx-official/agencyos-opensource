import type { Prisma } from '@prisma/client'
import type {
  InterviewReportDTO,
  InterviewResponseDTO,
  InterviewResponseRating,
  QuestionCategory,
  QuestionHistoryDTO,
} from '@agencyos/types'
import { prisma } from '../../shared/lib/prisma'
import {
  buildInterviewReport,
  interviewInclude,
  interviewResponseInclude,
  toInterviewResponseDTO,
} from './hiring.dto'
import { HiringError } from './hiring.service'
import { isManager, type Viewer } from './hiring-interviews.service'

type InterviewRow = {
  id: string
  candidateId: string
  interviewerId: string
  type: string
}

async function getInterviewOrThrow(id: string): Promise<InterviewRow> {
  const row = await prisma.interview.findUnique({
    where: { id },
    select: { id: true, candidateId: true, interviewerId: true, type: true },
  })
  if (!row) throw new HiringError('NOT_FOUND', 'Interview not found')
  return row
}

function assertCanRate(interview: InterviewRow, viewer: Viewer): void {
  if (isManager(viewer.role)) return
  if (interview.interviewerId === viewer.userId) return
  throw new HiringError('NOT_FOUND', 'Interview not found')
}

function shuffle<T>(arr: T[]): T[] {
  const out = [...arr]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

interface GenerateQuestionsInput {
  count?: number
  category?: 'All' | QuestionCategory
}

export async function generateQuestions(
  interviewId: string,
  viewer: Viewer,
  input: GenerateQuestionsInput,
): Promise<InterviewResponseDTO[]> {
  const interview = await getInterviewOrThrow(interviewId)
  assertCanRate(interview, viewer)

  const existing = await prisma.interviewQuestionResponse.findMany({
    where: { interviewId },
    select: { id: true, answer: true },
  })
  if (existing.some((r: { answer: string | null }) => r.answer !== null)) {
    throw new HiringError('CONFLICT', 'Cannot regenerate: answers have already been recorded')
  }

  const askedElsewhere = await prisma.interviewQuestionResponse.findMany({
    where: { candidateId: interview.candidateId, interviewId: { not: interviewId } },
    select: { questionId: true },
    distinct: ['questionId'],
  })
  const excludeIds = askedElsewhere.map((r: { questionId: string }) => r.questionId)

  const where: {
    interviewType: string
    isActive: boolean
    id?: { notIn: string[] }
    category?: QuestionCategory
  } = { interviewType: interview.type, isActive: true }
  if (excludeIds.length > 0) where.id = { notIn: excludeIds }
  if (input.category && input.category !== 'All') where.category = input.category

  const pool = (await prisma.question.findMany({
    where,
    select: { id: true, questionText: true },
  })) as { id: string; questionText: string }[]
  if (pool.length === 0) {
    throw new HiringError('VALIDATION', 'No matching questions available to generate')
  }

  const count = input.count ?? 10
  const picked = shuffle(pool).slice(0, count)

  await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    if (existing.length > 0) {
      await tx.interviewQuestionResponse.deleteMany({ where: { interviewId } })
    }
    await tx.interviewQuestionResponse.createMany({
      data: picked.map((q) => ({
        interviewId,
        candidateId: interview.candidateId,
        questionId: q.id,
        questionText: q.questionText,
        answer: null,
        rating: 'WRONG' as InterviewResponseRating,
      })),
    })
  })

  return listResponses(interviewId, viewer)
}

export async function listResponses(
  interviewId: string,
  viewer: Viewer,
): Promise<InterviewResponseDTO[]> {
  const interview = await getInterviewOrThrow(interviewId)
  assertCanRate(interview, viewer)
  const rows = await prisma.interviewQuestionResponse.findMany({
    where: { interviewId },
    include: interviewResponseInclude,
    orderBy: { createdAt: 'asc' },
  })
  return rows.map(toInterviewResponseDTO)
}

interface UpdateResponseInput {
  answer?: string | null
  rating?: InterviewResponseRating
  interviewerNotes?: string | null
}

export async function updateResponse(
  interviewId: string,
  responseId: string,
  viewer: Viewer,
  input: UpdateResponseInput,
): Promise<InterviewResponseDTO> {
  const interview = await getInterviewOrThrow(interviewId)
  assertCanRate(interview, viewer)

  const existing = await prisma.interviewQuestionResponse.findFirst({
    where: { id: responseId, interviewId },
    select: { id: true },
  })
  if (!existing) throw new HiringError('NOT_FOUND', 'Response not found')

  const data: UpdateResponseInput = {}
  if (input.answer !== undefined) data.answer = input.answer
  if (input.rating !== undefined) data.rating = input.rating
  if (input.interviewerNotes !== undefined) data.interviewerNotes = input.interviewerNotes

  const row = await prisma.interviewQuestionResponse.update({
    where: { id: responseId },
    data,
    include: interviewResponseInclude,
  })
  return toInterviewResponseDTO(row)
}

export async function deleteAllResponses(interviewId: string, viewer: Viewer): Promise<void> {
  if (!isManager(viewer.role)) throw new HiringError('NOT_FOUND', 'Interview not found')
  await getInterviewOrThrow(interviewId)
  await prisma.interviewQuestionResponse.deleteMany({ where: { interviewId } })
}

export async function getInterviewReport(
  interviewId: string,
  viewer: Viewer,
): Promise<InterviewReportDTO> {
  const interview = await getInterviewOrThrow(interviewId)
  assertCanRate(interview, viewer)
  const row = await prisma.interview.findUnique({
    where: { id: interviewId },
    include: interviewInclude,
  })
  const responses = await prisma.interviewQuestionResponse.findMany({
    where: { interviewId },
    include: interviewResponseInclude,
    orderBy: { createdAt: 'asc' },
  })
  return buildInterviewReport(row, responses)
}

export async function getCandidateQuestionHistory(
  candidateId: string,
  viewer: Viewer,
): Promise<QuestionHistoryDTO> {
  const candidate = await prisma.candidate.findUnique({
    where: { id: candidateId },
    select: { id: true },
  })
  if (!candidate) throw new HiringError('NOT_FOUND', 'Candidate not found')

  // A non-manager may only read history for a candidate they're assigned to (BOLA guard).
  if (!isManager(viewer.role)) {
    const assigned = await prisma.candidateStageInterviewer.findFirst({
      where: { candidateId, userId: viewer.userId },
      select: { id: true },
    })
    if (!assigned) throw new HiringError('NOT_FOUND', 'Candidate not found')
  }

  // Managers see every round; an interviewer sees only the interviews they conducted.
  const interviews = await prisma.interview.findMany({
    where: {
      candidateId,
      ...(isManager(viewer.role) ? {} : { interviewerId: viewer.userId }),
    },
    include: interviewInclude,
    orderBy: { scheduledAt: 'desc' },
  })

  const allResponses = await prisma.interviewQuestionResponse.findMany({
    where: {
      interviewId: { in: interviews.map((interview: (typeof interviews)[number]) => interview.id) },
    },
    include: interviewResponseInclude,
    orderBy: { createdAt: 'asc' },
  })
  const responsesByInterviewId = new Map<string, typeof allResponses>()
  for (const response of allResponses) {
    const bucket = responsesByInterviewId.get(response.interviewId)
    if (bucket) bucket.push(response)
    else responsesByInterviewId.set(response.interviewId, [response])
  }

  const interviewReports: InterviewReportDTO[] = []
  let totalQuestionsAsked = 0
  for (const interview of interviews) {
    const responses = responsesByInterviewId.get(interview.id) ?? []
    if (responses.length === 0) continue
    totalQuestionsAsked += responses.length
    interviewReports.push(buildInterviewReport(interview, responses))
  }

  return {
    candidateId,
    totalInterviews: interviewReports.length,
    totalQuestionsAsked,
    interviewReports,
  }
}
