import { describe, expect, it, vi, beforeEach } from 'vitest'

const queryRaw = vi.fn()
const interviewFindUnique = vi.fn()
const questionFindMany = vi.fn()
const iqrFindMany = vi.fn()
const iqrDeleteMany = vi.fn()
const iqrCreateMany = vi.fn()
const iqrFindUnique = vi.fn()

const iqrTx = {
  interviewQuestionResponse: {
    deleteMany: (...args: unknown[]) => iqrDeleteMany(...args),
    createMany: (...args: unknown[]) => iqrCreateMany(...args),
  },
}

vi.mock('../../../shared/lib/prisma', () => ({
  prisma: {
    $queryRaw: (...args: unknown[]) => queryRaw(...args),
    $transaction: (fn: (tx: typeof iqrTx) => unknown) => fn(iqrTx),
    interview: { findUnique: (...args: unknown[]) => interviewFindUnique(...args) },
    question: { findMany: (...args: unknown[]) => questionFindMany(...args) },
    interviewQuestionResponse: {
      findMany: (...args: unknown[]) => iqrFindMany(...args),
      deleteMany: (...args: unknown[]) => iqrDeleteMany(...args),
      createMany: (...args: unknown[]) => iqrCreateMany(...args),
      findUnique: (...args: unknown[]) => iqrFindUnique(...args),
    },
  },
}))

vi.mock('../../../shared/lib/storage', () => ({
  getPresignedUrl: vi.fn(async (key: string) => `https://signed/${key}`),
}))

import { nextJobCode } from '../hiring.service'
import {
  toPositionDTO,
  toJobOpeningDTO,
  toCandidateDTO,
  toInterviewDTO,
  toStageAssignmentDTO,
  sanitizeCandidateForAssignee,
} from '../hiring.dto'
import { isManager } from '../hiring-interviews.service'
import { generateQuestions } from '../hiring-interview-questions.service'

describe('nextJobCode', () => {
  beforeEach(() => queryRaw.mockReset())

  it('starts at 001 when no codes exist for the year', async () => {
    queryRaw.mockResolvedValue([{ max: null }])
    expect(await nextJobCode(2026)).toBe('JO-2026-001')
  })

  it('increments and zero-pads the max suffix', async () => {
    queryRaw.mockResolvedValue([{ max: 7 }])
    expect(await nextJobCode(2026)).toBe('JO-2026-008')
  })

  it('does not pad past three digits', async () => {
    queryRaw.mockResolvedValue([{ max: 999 }])
    expect(await nextJobCode(2026)).toBe('JO-2026-1000')
  })
})

const baseDates = {
  createdAt: new Date('2026-01-02T03:04:05.000Z'),
  updatedAt: new Date('2026-01-03T00:00:00.000Z'),
}

describe('DTO mapping', () => {
  it('flattens position creator name and openings count', () => {
    const dto = toPositionDTO({
      id: 'p1',
      title: 'Engineer',
      description: null,
      createdById: 'u1',
      createdBy: { firstName: 'Ada', lastName: 'Lovelace' },
      _count: { jobOpenings: 3 },
      ...baseDates,
    } as never)
    expect(dto.createdByName).toBe('Ada Lovelace')
    expect(dto.openingsCount).toBe(3)
    expect(dto.createdAt).toBe('2026-01-02T03:04:05.000Z')
  })

  it('flattens job opening position title and candidates count, deadline as date-only', () => {
    const dto = toJobOpeningDTO({
      id: 'j1',
      jobCode: 'JO-2026-001',
      positionId: 'p1',
      position: { title: 'Engineer' },
      quantity: 2,
      deadline: new Date('2026-05-01T12:00:00.000Z'),
      description: null,
      requirements: null,
      salaryRange: null,
      status: 'ACTIVE',
      createdById: 'u1',
      createdBy: { firstName: 'Ada', lastName: 'Lovelace' },
      _count: { candidates: 5 },
      ...baseDates,
    } as never)
    expect(dto.positionTitle).toBe('Engineer')
    expect(dto.candidatesCount).toBe(5)
    expect(dto.deadline).toBe('2026-05-01')
  })

  it('signs the resume URL and flattens applied job opening fields', async () => {
    const dto = await toCandidateDTO({
      id: 'c1',
      name: 'Grace Hopper',
      email: 'grace@example.com',
      phone: null,
      city: null,
      institute: null,
      educationLevel: 'MS Software Engineering',
      graduationYear: null,
      currentPosition: null,
      currentCompany: null,
      experienceYears: null,
      noticePeriod: null,
      reasonToSwitch: null,
      currentSalary: null,
      expectedSalary: null,
      expectedSalaryPartTime: null,
      appliedJobOpeningId: 'j1',
      appliedJobOpening: { jobCode: 'JO-2026-001', position: { title: 'Engineer' } },
      resumeStorageKey: 'resumes/abc.pdf',
      resumeFileName: 'cv.pdf',
      resumeExtraction: {
        status: 'EXTRACTED',
        errorMessage: null,
        extractedAt: new Date('2026-08-28T09:00:00.000Z'),
      },
      applicationMessage: 'Please consider my application.',
      applicationEmailSubject: 'Application for Acme',
      applicationEmailReceivedAt: new Date('2026-08-20T10:00:00.000Z'),
      loomLink: null,
      hrRemarks: null,
      interviewerRemarks: null,
      status: 'NEW_APPLICANTS',
      createdById: 'u1',
      createdBy: { firstName: 'Ada', lastName: 'Lovelace' },
      ...baseDates,
    } as never)
    expect(dto.resumeUrl).toBe('https://signed/resumes/abc.pdf')
    expect(dto.appliedJobOpeningCode).toBe('JO-2026-001')
    expect(dto.appliedJobOpeningTitle).toBe('Engineer')
    expect(dto.applicationMessage).toBe('Please consider my application.')
    expect(dto.applicationEmailSubject).toBe('Application for Acme')
    expect(dto.applicationEmailReceivedAt).toBe('2026-08-20T10:00:00.000Z')
    expect(dto.educationLevel).toBe('MS Software Engineering')
    expect(dto.resumeExtraction).toEqual({
      status: 'EXTRACTED',
      errorMessage: null,
      extractedAt: '2026-08-28T09:00:00.000Z',
    })
  })

  it('leaves resumeUrl null when no storage key', async () => {
    const dto = await toCandidateDTO({
      id: 'c2',
      name: 'No Resume',
      email: null,
      phone: null,
      city: null,
      institute: null,
      educationLevel: null,
      graduationYear: null,
      currentPosition: null,
      currentCompany: null,
      experienceYears: null,
      noticePeriod: null,
      reasonToSwitch: null,
      currentSalary: null,
      expectedSalary: null,
      expectedSalaryPartTime: null,
      appliedJobOpeningId: null,
      appliedJobOpening: null,
      resumeStorageKey: null,
      resumeFileName: null,
      resumeExtraction: null,
      applicationMessage: null,
      applicationEmailSubject: null,
      applicationEmailReceivedAt: null,
      loomLink: null,
      hrRemarks: null,
      interviewerRemarks: null,
      status: 'NEW_APPLICANTS',
      createdById: 'u1',
      createdBy: { firstName: 'Ada', lastName: 'Lovelace' },
      ...baseDates,
    } as never)
    expect(dto.resumeUrl).toBeNull()
    expect(dto.appliedJobOpeningCode).toBeNull()
    expect(dto.resumeExtraction).toEqual({
      status: 'NOT_STARTED',
      errorMessage: null,
      extractedAt: null,
    })
  })
})

describe('interview DTO + scoping helpers', () => {
  it('derives scheduledDate/scheduledTime and flattens names', () => {
    const dto = toInterviewDTO({
      id: 'i1',
      candidateId: 'c1',
      candidate: { name: 'Grace Hopper', email: 'grace@example.com', phone: '+1 555' },
      interviewerId: 'u2',
      interviewer: { firstName: 'Alan', lastName: 'Turing', email: 'alan@example.com' },
      type: 'TECHNICAL_INTERVIEW',
      scheduledAt: new Date('2026-06-20T14:30:00.000Z'),
      durationMinutes: 45,
      location: null,
      meetingLink: null,
      status: 'SCHEDULED',
      notes: null,
      feedback: null,
      rating: null,
      createdById: 'u1',
      createdBy: { firstName: 'Ada', lastName: 'Lovelace' },
      _count: { responses: 3 },
      ...baseDates,
    } as never)
    expect(dto.scheduledDate).toBe('2026-06-20')
    expect(dto.scheduledTime).toBe('14:30')
    expect(dto.candidateName).toBe('Grace Hopper')
    expect(dto.candidateEmail).toBe('grace@example.com')
    expect(dto.candidatePhone).toBe('+1 555')
    expect(dto.interviewerName).toBe('Alan Turing')
    expect(dto.interviewerEmail).toBe('alan@example.com')
    expect(dto.responseCount).toBe(3)
  })

  it('buckets stage assignment rows by stage', () => {
    const dto = toStageAssignmentDTO([
      {
        stage: 'CALL_INTERVIEW',
        user: {
          id: 'u2',
          firstName: 'Alan',
          lastName: 'Turing',
          email: 'a@x.com',
          role: 'BUILDER',
        },
      },
      {
        stage: 'FINAL_INTERVIEW',
        user: { id: 'u3', firstName: 'Bea', lastName: 'Webb', email: 'b@x.com', role: 'HR' },
      },
    ] as never)
    expect(dto.callInterview).toHaveLength(1)
    expect(dto.callInterview[0]).toMatchObject({
      id: 'u2',
      name: 'Alan Turing',
      email: 'a@x.com',
      role: 'BUILDER',
    })
    expect(dto.technicalInterview).toHaveLength(0)
    expect(dto.finalInterview[0]?.name).toBe('Bea Webb')
  })

  it('nulls compensation + hrRemarks for assignees, keeps the rest', () => {
    const masked = sanitizeCandidateForAssignee({
      id: 'c1',
      name: 'Grace Hopper',
      currentSalary: 100,
      expectedSalary: 200,
      expectedSalaryPartTime: 50,
      hrRemarks: 'secret',
      interviewerRemarks: 'visible',
      status: 'SCREENED',
    } as never)
    expect(masked.currentSalary).toBeNull()
    expect(masked.expectedSalary).toBeNull()
    expect(masked.expectedSalaryPartTime).toBeNull()
    expect(masked.hrRemarks).toBeNull()
    expect(masked.interviewerRemarks).toBe('visible')
    expect(masked.name).toBe('Grace Hopper')
  })

  it('isManager is true only for OWNER/HR', () => {
    expect(isManager('OWNER')).toBe(true)
    expect(isManager('HR')).toBe(true)
    expect(isManager('BUILDER')).toBe(false)
    expect(isManager('BD')).toBe(false)
  })
})

describe('generateQuestions', () => {
  const viewer = { userId: 'mgr', role: 'OWNER' }
  const interview = {
    id: 'i1',
    candidateId: 'c1',
    interviewerId: 'u2',
    type: 'TECHNICAL_INTERVIEW',
  }

  beforeEach(() => {
    interviewFindUnique.mockReset()
    questionFindMany.mockReset()
    iqrFindMany.mockReset()
    iqrDeleteMany.mockReset()
    iqrCreateMany.mockReset()
    iqrFindUnique.mockReset()
    interviewFindUnique.mockResolvedValue(interview)
  })

  it('excludes questions asked in the candidate other interviews', async () => {
    iqrFindMany
      .mockResolvedValueOnce([]) // existing for this interview
      .mockResolvedValueOnce([{ questionId: 'qX' }, { questionId: 'qY' }]) // asked elsewhere
      .mockResolvedValueOnce([]) // listResponses materialized
    questionFindMany.mockResolvedValue([{ id: 'q1', questionText: 'Q1' }])

    await generateQuestions('i1', viewer, { count: 5 })

    const where = questionFindMany.mock.calls[0][0].where
    expect(where.interviewType).toBe('TECHNICAL_INTERVIEW')
    expect(where.isActive).toBe(true)
    expect(where.id.notIn).toEqual(['qX', 'qY'])
    expect(iqrCreateMany).toHaveBeenCalledOnce()
  })

  it('blocks regeneration when a real answer exists', async () => {
    iqrFindMany.mockResolvedValueOnce([{ id: 'r1', answer: 'an answer' }])
    await expect(generateQuestions('i1', viewer, {})).rejects.toMatchObject({ code: 'CONFLICT' })
    expect(iqrDeleteMany).not.toHaveBeenCalled()
    expect(iqrCreateMany).not.toHaveBeenCalled()
  })

  it('deletes placeholder rows then regenerates when no answers exist', async () => {
    iqrFindMany
      .mockResolvedValueOnce([{ id: 'r1', answer: null }]) // placeholders only
      .mockResolvedValueOnce([]) // asked elsewhere
      .mockResolvedValueOnce([]) // listResponses
    questionFindMany.mockResolvedValue([{ id: 'q1', questionText: 'Q1' }])

    await generateQuestions('i1', viewer, {})

    expect(iqrDeleteMany).toHaveBeenCalledOnce()
    expect(iqrCreateMany).toHaveBeenCalledOnce()
  })
})
