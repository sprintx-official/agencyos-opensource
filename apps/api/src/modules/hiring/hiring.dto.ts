import type { Prisma } from '@prisma/client'
import type {
  CandidateDTO,
  CandidateResumeExtractionDTO,
  CandidateStatus,
  EducationLevel,
  InterviewDTO,
  InterviewReportDTO,
  InterviewResponseDTO,
  InterviewResponseRating,
  InterviewStatus,
  JobOpeningDTO,
  JobOpeningStatus,
  PositionDTO,
  PositionStatus,
  QuestionCategory,
  QuestionDTO,
  QuestionInterviewType,
  StageAssignmentDTO,
} from '@agencyos/types'
import { getPresignedUrl } from '../../shared/lib/storage'

const userName = { select: { firstName: true, lastName: true } } as const

export const positionInclude = {
  createdBy: userName,
  _count: { select: { jobOpenings: { where: { deletedAt: null } } } },
} satisfies Prisma.PositionInclude

export const jobOpeningInclude = {
  createdBy: userName,
  position: { select: { title: true, department: true, location: true } },
  _count: { select: { candidates: { where: { deletedAt: null } } } },
} satisfies Prisma.JobOpeningInclude

export const candidateInclude = {
  createdBy: userName,
  appliedJobOpening: { select: { jobCode: true, position: { select: { title: true } } } },
  resumeExtraction: { select: { status: true, errorMessage: true, extractedAt: true } },
} satisfies Prisma.CandidateInclude

export const questionInclude = {
  createdBy: userName,
} satisfies Prisma.QuestionInclude

type PositionRow = Prisma.PositionGetPayload<{ include: typeof positionInclude }>
type JobOpeningRow = Prisma.JobOpeningGetPayload<{ include: typeof jobOpeningInclude }>
type CandidateRow = Prisma.CandidateGetPayload<{ include: typeof candidateInclude }>
type QuestionRow = Prisma.QuestionGetPayload<{ include: typeof questionInclude }>

function fullName(u: { firstName: string; lastName: string } | null | undefined): string | null {
  return u ? `${u.firstName} ${u.lastName}`.trim() : null
}

function dateOnly(d: Date | null): string | null {
  return d ? d.toISOString().slice(0, 10) : null
}

function toResumeExtractionDTO(
  row: CandidateRow['resumeExtraction'],
): CandidateResumeExtractionDTO {
  if (!row) return { status: 'NOT_STARTED', errorMessage: null, extractedAt: null }
  return {
    status: row.status,
    errorMessage: row.errorMessage,
    extractedAt: row.extractedAt?.toISOString() ?? null,
  }
}

export function toPositionDTO(r: PositionRow): PositionDTO {
  return {
    id: r.id,
    title: r.title,
    description: r.description,
    department: r.department,
    location: r.location,
    status: r.status as PositionStatus,
    openingsCount: r._count.jobOpenings,
    createdById: r.createdById,
    createdByName: fullName(r.createdBy),
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  }
}

export function toJobOpeningDTO(r: JobOpeningRow): JobOpeningDTO {
  return {
    id: r.id,
    jobCode: r.jobCode,
    positionId: r.positionId,
    positionTitle: r.position?.title ?? null,
    department: r.position?.department ?? null,
    location: r.position?.location ?? null,
    quantity: r.quantity,
    deadline: dateOnly(r.deadline),
    description: r.description,
    requirements: r.requirements,
    salaryRange: r.salaryRange,
    status: r.status as JobOpeningStatus,
    candidatesCount: r._count.candidates,
    createdById: r.createdById,
    createdByName: fullName(r.createdBy),
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  }
}

export async function toCandidateDTO(r: CandidateRow): Promise<CandidateDTO> {
  const resumeUrl = r.resumeStorageKey ? await getPresignedUrl(r.resumeStorageKey) : null
  return {
    id: r.id,
    name: r.name,
    email: r.email,
    phone: r.phone,
    city: r.city,
    institute: r.institute,
    educationLevel: r.educationLevel as EducationLevel | null,
    graduationYear: r.graduationYear,
    currentPosition: r.currentPosition,
    currentCompany: r.currentCompany,
    experienceYears: r.experienceYears,
    noticePeriod: r.noticePeriod,
    reasonToSwitch: r.reasonToSwitch,
    currentSalary: r.currentSalary,
    expectedSalary: r.expectedSalary,
    expectedSalaryPartTime: r.expectedSalaryPartTime,
    appliedJobOpeningId: r.appliedJobOpeningId,
    appliedJobOpeningCode: r.appliedJobOpening?.jobCode ?? null,
    appliedJobOpeningTitle: r.appliedJobOpening?.position?.title ?? null,
    resumeFileName: r.resumeFileName,
    resumeUrl,
    resumeExtraction: toResumeExtractionDTO(r.resumeExtraction),
    applicationMessage: r.applicationMessage,
    applicationEmailSubject: r.applicationEmailSubject,
    applicationEmailReceivedAt: r.applicationEmailReceivedAt?.toISOString() ?? null,
    loomLink: r.loomLink,
    hrRemarks: r.hrRemarks,
    interviewerRemarks: r.interviewerRemarks,
    status: r.status as CandidateStatus,
    createdById: r.createdById,
    createdByName: fullName(r.createdBy),
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  }
}

export function toQuestionDTO(r: QuestionRow): QuestionDTO {
  return {
    id: r.id,
    questionText: r.questionText,
    idealAnswer: r.idealAnswer,
    category: r.category as QuestionCategory,
    interviewType: r.interviewType as QuestionInterviewType,
    tags: r.tags,
    isActive: r.isActive,
    createdById: r.createdById,
    createdByName: fullName(r.createdBy),
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  }
}

export const interviewInclude = {
  candidate: { select: { name: true, email: true, phone: true } },
  interviewer: { select: { firstName: true, lastName: true, email: true } },
  createdBy: userName,
  _count: { select: { responses: true } },
} satisfies Prisma.InterviewInclude

type InterviewRow = Prisma.InterviewGetPayload<{ include: typeof interviewInclude }>

export function toInterviewDTO(r: InterviewRow): InterviewDTO {
  const iso = r.scheduledAt.toISOString()
  return {
    id: r.id,
    candidateId: r.candidateId,
    candidateName: r.candidate?.name ?? '',
    candidateEmail: r.candidate?.email ?? null,
    candidatePhone: r.candidate?.phone ?? null,
    interviewerId: r.interviewerId,
    interviewerName: fullName(r.interviewer),
    interviewerEmail: r.interviewer?.email ?? null,
    type: r.type as QuestionInterviewType,
    responseCount: r._count.responses,
    scheduledAt: iso,
    scheduledDate: iso.slice(0, 10),
    scheduledTime: iso.slice(11, 16),
    durationMinutes: r.durationMinutes,
    location: r.location,
    meetingLink: r.meetingLink,
    status: r.status as InterviewStatus,
    notes: r.notes,
    feedback: r.feedback,
    rating: r.rating,
    createdById: r.createdById,
    createdByName: fullName(r.createdBy),
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  }
}

export const stageAssignmentSelect = {
  stage: true,
  user: { select: { id: true, firstName: true, lastName: true, email: true, role: true } },
} satisfies Prisma.CandidateStageInterviewerSelect

type StageAssignmentRow = Prisma.CandidateStageInterviewerGetPayload<{
  select: typeof stageAssignmentSelect
}>

const STAGE_KEY: Record<string, keyof StageAssignmentDTO> = {
  CALL_INTERVIEW: 'callInterview',
  TECHNICAL_INTERVIEW: 'technicalInterview',
  FINAL_INTERVIEW: 'finalInterview',
}

export function toStageAssignmentDTO(rows: StageAssignmentRow[]): StageAssignmentDTO {
  const out: StageAssignmentDTO = { callInterview: [], technicalInterview: [], finalInterview: [] }
  for (const r of rows) {
    const key = STAGE_KEY[r.stage]
    if (!key) continue
    out[key].push({
      id: r.user.id,
      name: fullName(r.user) ?? '',
      email: r.user.email,
      role: r.user.role,
    })
  }
  return out
}

export function sanitizeCandidateForAssignee(dto: CandidateDTO): CandidateDTO {
  return {
    ...dto,
    currentSalary: null,
    expectedSalary: null,
    expectedSalaryPartTime: null,
    hrRemarks: null,
    resumeExtraction: { ...dto.resumeExtraction, errorMessage: null },
  }
}

export const interviewResponseInclude = {
  question: { select: { category: true, tags: true, idealAnswer: true } },
} satisfies Prisma.InterviewQuestionResponseInclude

type InterviewResponseRow = Prisma.InterviewQuestionResponseGetPayload<{
  include: typeof interviewResponseInclude
}>

export function toInterviewResponseDTO(r: InterviewResponseRow): InterviewResponseDTO {
  return {
    id: r.id,
    interviewId: r.interviewId,
    questionId: r.questionId,
    questionText: r.questionText,
    idealAnswer: r.question.idealAnswer,
    answer: r.answer,
    rating: r.rating as InterviewResponseRating,
    interviewerNotes: r.interviewerNotes,
    category: r.question.category as QuestionCategory,
    tags: r.question.tags,
  }
}

const RATING_POINTS: Record<InterviewResponseRating, number> = {
  CORRECT: 1,
  PARTIAL_CORRECT: 0.5,
  WRONG: 0,
}

interface InterviewScore {
  totalQuestions: number
  correctCount: number
  partialCount: number
  wrongCount: number
  totalPoints: number
  scorePercentage: number
}

export function scoreResponses(rows: { rating: InterviewResponseRating }[]): InterviewScore {
  let correctCount = 0
  let partialCount = 0
  let wrongCount = 0
  let totalPoints = 0
  for (const r of rows) {
    totalPoints += RATING_POINTS[r.rating]
    if (r.rating === 'CORRECT') correctCount++
    else if (r.rating === 'PARTIAL_CORRECT') partialCount++
    else wrongCount++
  }
  const totalQuestions = rows.length
  const scorePercentage =
    totalQuestions === 0 ? 0 : Math.round((totalPoints / totalQuestions) * 100)
  return { totalQuestions, correctCount, partialCount, wrongCount, totalPoints, scorePercentage }
}

export function buildInterviewReport(
  interviewRow: InterviewRow,
  responseRows: InterviewResponseRow[],
): InterviewReportDTO {
  const responses = responseRows.map(toInterviewResponseDTO)
  const score = scoreResponses(responses)
  return {
    interview: toInterviewDTO(interviewRow),
    ...score,
    responses,
  }
}
