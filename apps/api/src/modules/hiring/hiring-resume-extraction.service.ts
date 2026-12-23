import type { CandidateResumeExtractionDTO } from '@agencyos/types'
import { prisma } from '../../shared/lib/prisma'
import { ChecklistError } from '../_shared/checklist'
import { enqueueResumeExtraction } from './hiring-resume-extraction.worker'

type ExtractionRow = {
  status: 'PENDING' | 'PROCESSING' | 'EXTRACTED' | 'FAILED'
  errorMessage: string | null
  extractedAt: Date | null
}

function toDTO(row: ExtractionRow | null): CandidateResumeExtractionDTO {
  if (!row) return { status: 'NOT_STARTED', errorMessage: null, extractedAt: null }
  return {
    status: row.status,
    errorMessage: row.errorMessage,
    extractedAt: row.extractedAt?.toISOString() ?? null,
  }
}

function inferResumeMimeType(fileName: string | null): string | null {
  const name = fileName?.toLowerCase()
  if (name?.endsWith('.pdf')) return 'application/pdf'
  if (name?.endsWith('.docx')) {
    return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  }
  if (name?.endsWith('.doc')) return 'application/msword'
  return null
}

export async function getResumeExtraction(
  candidateId: string,
): Promise<CandidateResumeExtractionDTO> {
  const candidate = await prisma.candidate.findUnique({
    where: { id: candidateId },
    select: { id: true, resumeExtraction: true },
  })
  if (!candidate) throw new ChecklistError('NOT_FOUND', 'Candidate not found')
  return toDTO(candidate.resumeExtraction)
}

export async function startResumeExtraction(
  candidateId: string,
): Promise<CandidateResumeExtractionDTO> {
  const candidate = await prisma.candidate.findUnique({
    where: { id: candidateId },
    select: {
      id: true,
      resumeStorageKey: true,
      resumeMimeType: true,
      resumeFileName: true,
      resumeExtraction: true,
    },
  })
  if (!candidate) throw new ChecklistError('NOT_FOUND', 'Candidate not found')
  if (!candidate.resumeStorageKey) {
    throw new ChecklistError('VALIDATION', 'Upload a CV before filling candidate data')
  }
  const mimeType = candidate.resumeMimeType ?? inferResumeMimeType(candidate.resumeFileName)
  if (!mimeType) throw new ChecklistError('VALIDATION', 'This CV file type cannot be extracted')

  const existing = candidate.resumeExtraction
  if (existing?.sourceStorageKey === candidate.resumeStorageKey && existing.status !== 'FAILED') {
    return toDTO(existing)
  }

  const extraction = existing
    ? await prisma.candidateResumeExtraction.update({
        where: { id: existing.id },
        data: {
          sourceStorageKey: candidate.resumeStorageKey,
          status: 'PENDING',
          markdownStorageKey: null,
          extractor: null,
          extractorVer: null,
          errorCode: null,
          errorMessage: null,
          queuedAt: new Date(),
          startedAt: null,
          extractedAt: null,
        },
      })
    : await prisma.candidateResumeExtraction.create({
        data: {
          candidateId,
          sourceStorageKey: candidate.resumeStorageKey,
          status: 'PENDING',
        },
      })

  try {
    await enqueueResumeExtraction({
      extractionId: extraction.id,
      candidateId,
      sourceStorageKey: candidate.resumeStorageKey,
      mimeType,
    })
  } catch (err) {
    await prisma.candidateResumeExtraction
      .update({
        where: { id: extraction.id },
        data: {
          status: 'FAILED',
          errorCode: 'queue_unavailable',
          errorMessage: 'CV extraction could not be queued. Retry the extraction.',
        },
      })
      .catch(() => undefined)
    throw err
  }
  return toDTO(extraction)
}
