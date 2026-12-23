import { Prisma } from '@prisma/client'
import type { CandidateDTO, CandidateStatus, EducationLevel } from '@agencyos/types'
import { prisma } from '../../shared/lib/prisma'
import { logger } from '../../shared/lib/logger'
import { ChecklistError } from '../_shared/checklist'
import { deleteBundle } from '../file-intelligence/r2-bundle'
import { candidateInclude, toCandidateDTO } from './hiring.dto'

interface CreateCandidateInput {
  name: string
  email?: string
  phone?: string
  city?: string
  institute?: string
  educationLevel?: EducationLevel
  graduationYear?: number
  currentPosition?: string
  currentCompany?: string
  experienceYears?: number
  noticePeriod?: string
  reasonToSwitch?: string
  currentSalary?: number
  expectedSalary?: number
  expectedSalaryPartTime?: number
  appliedJobOpeningId?: string
  loomLink?: string
  hrRemarks?: string
  interviewerRemarks?: string
  status?: CandidateStatus
}

async function assertJobOpeningExists(id: string): Promise<void> {
  const opening = await prisma.jobOpening.findUnique({ where: { id }, select: { id: true } })
  if (!opening) throw new ChecklistError('VALIDATION', 'Selected job opening not found')
}

export async function createCandidate(
  createdById: string,
  input: CreateCandidateInput,
): Promise<CandidateDTO> {
  if (input.appliedJobOpeningId) await assertJobOpeningExists(input.appliedJobOpeningId)

  const created = await prisma.candidate.create({
    data: {
      name: input.name,
      email: input.email ?? null,
      phone: input.phone ?? null,
      city: input.city ?? null,
      institute: input.institute ?? null,
      educationLevel: input.educationLevel ?? null,
      graduationYear: input.graduationYear ?? null,
      currentPosition: input.currentPosition ?? null,
      currentCompany: input.currentCompany ?? null,
      experienceYears: input.experienceYears ?? null,
      noticePeriod: input.noticePeriod ?? null,
      reasonToSwitch: input.reasonToSwitch ?? null,
      currentSalary: input.currentSalary ?? null,
      expectedSalary: input.expectedSalary ?? null,
      expectedSalaryPartTime: input.expectedSalaryPartTime ?? null,
      appliedJobOpeningId: input.appliedJobOpeningId ?? null,
      loomLink: input.loomLink ?? null,
      hrRemarks: input.hrRemarks ?? null,
      interviewerRemarks: input.interviewerRemarks ?? null,
      status: input.status ?? undefined,
      createdById,
    },
    include: candidateInclude,
  })
  return toCandidateDTO(created)
}

interface UpdateCandidateInput {
  name?: string
  email?: string | null
  phone?: string | null
  city?: string | null
  institute?: string | null
  educationLevel?: EducationLevel | null
  graduationYear?: number | null
  currentPosition?: string | null
  currentCompany?: string | null
  experienceYears?: number | null
  noticePeriod?: string | null
  reasonToSwitch?: string | null
  currentSalary?: number | null
  expectedSalary?: number | null
  expectedSalaryPartTime?: number | null
  appliedJobOpeningId?: string | null
  loomLink?: string | null
  hrRemarks?: string | null
  interviewerRemarks?: string | null
  status?: CandidateStatus
}

export async function updateCandidate(
  id: string,
  input: UpdateCandidateInput,
): Promise<CandidateDTO> {
  const existing = await prisma.candidate.findUnique({ where: { id }, select: { id: true } })
  if (!existing) throw new ChecklistError('NOT_FOUND', 'Candidate not found')

  if (input.appliedJobOpeningId) await assertJobOpeningExists(input.appliedJobOpeningId)

  const data: Prisma.CandidateUpdateInput = {}
  if (input.name !== undefined) data.name = input.name
  if (input.email !== undefined) data.email = input.email
  if (input.phone !== undefined) data.phone = input.phone
  if (input.city !== undefined) data.city = input.city
  if (input.institute !== undefined) data.institute = input.institute
  if (input.educationLevel !== undefined) data.educationLevel = input.educationLevel
  if (input.graduationYear !== undefined) data.graduationYear = input.graduationYear
  if (input.currentPosition !== undefined) data.currentPosition = input.currentPosition
  if (input.currentCompany !== undefined) data.currentCompany = input.currentCompany
  if (input.experienceYears !== undefined) data.experienceYears = input.experienceYears
  if (input.noticePeriod !== undefined) data.noticePeriod = input.noticePeriod
  if (input.reasonToSwitch !== undefined) data.reasonToSwitch = input.reasonToSwitch
  if (input.currentSalary !== undefined) data.currentSalary = input.currentSalary
  if (input.expectedSalary !== undefined) data.expectedSalary = input.expectedSalary
  if (input.expectedSalaryPartTime !== undefined) {
    data.expectedSalaryPartTime = input.expectedSalaryPartTime
  }
  if (input.appliedJobOpeningId !== undefined) {
    data.appliedJobOpening = input.appliedJobOpeningId
      ? { connect: { id: input.appliedJobOpeningId } }
      : { disconnect: true }
  }
  if (input.loomLink !== undefined) data.loomLink = input.loomLink
  if (input.hrRemarks !== undefined) data.hrRemarks = input.hrRemarks
  if (input.interviewerRemarks !== undefined) data.interviewerRemarks = input.interviewerRemarks
  if (input.status !== undefined) data.status = input.status

  const updated = await prisma.candidate.update({ where: { id }, data, include: candidateInclude })
  return toCandidateDTO(updated)
}

export async function updateCandidateStatus(
  id: string,
  status: CandidateStatus,
): Promise<CandidateDTO> {
  const existing = await prisma.candidate.findUnique({ where: { id }, select: { id: true } })
  if (!existing) throw new ChecklistError('NOT_FOUND', 'Candidate not found')
  await prisma.candidate.update({ where: { id }, data: { status } })
  return getCandidate(id)
}

export async function setCandidateResume(
  id: string,
  resumeStorageKey: string,
  resumeFileName: string,
  resumeMimeType: string,
  resumeFileSize: number,
): Promise<CandidateDTO> {
  const existing = await prisma.candidate.findUnique({
    where: { id },
    select: { id: true, resumeExtraction: { select: { id: true } } },
  })
  if (!existing) throw new ChecklistError('NOT_FOUND', 'Candidate not found')
  await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    await tx.candidate.update({
      where: { id },
      data: { resumeStorageKey, resumeFileName, resumeMimeType, resumeFileSize },
    })
    await tx.candidateResumeExtraction.deleteMany({ where: { candidateId: id } })
  })
  if (existing.resumeExtraction) {
    await deleteBundle(`candidate-resume-${existing.resumeExtraction.id}`).catch((err) =>
      logger.error({ err, candidateId: id }, 'failed to delete replaced CV extraction'),
    )
  }
  return getCandidate(id)
}

export async function deleteCandidate(id: string): Promise<{ id: string }> {
  const existing = await prisma.candidate.findUnique({
    where: { id },
    select: { id: true, resumeExtraction: { select: { id: true } } },
  })
  if (!existing) throw new ChecklistError('NOT_FOUND', 'Candidate not found')

  await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    await tx.interview.updateMany({
      where: { candidateId: id, deletedAt: null },
      data: { deletedAt: new Date() },
    })
    await tx.candidateStageInterviewer.deleteMany({ where: { candidateId: id } })
    await tx.candidateResumeExtraction.deleteMany({ where: { candidateId: id } })
    await tx.candidate.update({ where: { id }, data: { deletedAt: new Date() } })
  })
  if (existing.resumeExtraction) {
    await deleteBundle(`candidate-resume-${existing.resumeExtraction.id}`).catch((err) =>
      logger.error({ err, candidateId: id }, 'failed to delete candidate CV extraction'),
    )
  }
  return { id }
}

interface ListCandidatesFilter {
  status?: CandidateStatus
  jobOpeningId?: string
  q?: string
}

export async function listCandidates(filter: ListCandidatesFilter): Promise<CandidateDTO[]> {
  const where: Prisma.CandidateWhereInput = {}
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
  return Promise.all(rows.map(toCandidateDTO))
}

export async function getCandidate(id: string): Promise<CandidateDTO> {
  const row = await prisma.candidate.findUnique({ where: { id }, include: candidateInclude })
  if (!row) throw new ChecklistError('NOT_FOUND', 'Candidate not found')
  return toCandidateDTO(row)
}
