import express from 'express'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  candidateFindUnique: vi.fn(),
  candidateUpdate: vi.fn(),
  extractionDeleteMany: vi.fn(),
  interviewUpdateMany: vi.fn(),
  interviewerDeleteMany: vi.fn(),
  deleteBundle: vi.fn(),
  uploadFile: vi.fn(),
  setCandidateResume: vi.fn(),
  startResumeExtraction: vi.fn(),
}))

const tx = {
  candidate: { update: mocks.candidateUpdate },
  candidateResumeExtraction: { deleteMany: mocks.extractionDeleteMany },
  interview: { updateMany: mocks.interviewUpdateMany },
  candidateStageInterviewer: { deleteMany: mocks.interviewerDeleteMany },
}

vi.mock('../../shared/lib/prisma', () => ({
  prisma: {
    candidate: { findUnique: mocks.candidateFindUnique },
    $transaction: (fn: (client: typeof tx) => unknown) => fn(tx),
  },
}))
vi.mock('./hiring.dto', () => ({
  candidateInclude: {},
  toCandidateDTO: (value: unknown) => value,
}))
vi.mock('../file-intelligence/r2-bundle', () => ({ deleteBundle: mocks.deleteBundle }))
vi.mock('../../shared/lib/logger', () => ({ logger: { error: vi.fn() } }))

import { deleteCandidate, setCandidateResume } from './hiring-candidates.service'

describe('candidate CV replacement cleanup', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.deleteBundle.mockResolvedValue(undefined)
  })

  it('stores source metadata and removes the previous Markdown bundle', async () => {
    mocks.candidateFindUnique
      .mockResolvedValueOnce({ id: 'candidate-1', resumeExtraction: { id: 'extraction-1' } })
      .mockResolvedValueOnce({ id: 'candidate-1' })

    await setCandidateResume('candidate-1', 'resumes/new.pdf', 'new.pdf', 'application/pdf', 1234)

    expect(mocks.candidateUpdate).toHaveBeenCalledWith({
      where: { id: 'candidate-1' },
      data: {
        resumeStorageKey: 'resumes/new.pdf',
        resumeFileName: 'new.pdf',
        resumeMimeType: 'application/pdf',
        resumeFileSize: 1234,
      },
    })
    expect(mocks.extractionDeleteMany).toHaveBeenCalledWith({
      where: { candidateId: 'candidate-1' },
    })
    expect(mocks.deleteBundle).toHaveBeenCalledWith('candidate-resume-extraction-1')
  })

  it('removes derived Markdown when a candidate is deleted', async () => {
    mocks.candidateFindUnique.mockResolvedValue({
      id: 'candidate-1',
      resumeExtraction: { id: 'extraction-1' },
    })

    await deleteCandidate('candidate-1')

    expect(mocks.extractionDeleteMany).toHaveBeenCalledWith({
      where: { candidateId: 'candidate-1' },
    })
    expect(mocks.deleteBundle).toHaveBeenCalledWith('candidate-resume-extraction-1')
  })
})

vi.mock('./hiring-resume.service', () => ({ getCandidateResume: vi.fn() }))
vi.mock('./hiring.access', () => ({
  requireTeam: (_req: unknown, _res: unknown, next: () => void) => next(),
  requireManager: (_req: unknown, _res: unknown, next: () => void) => next(),
  viewerOf: vi.fn(),
  handleHiringError: vi.fn(() => false),
}))
vi.mock('../../shared/middleware/validate', () => ({
  validate: () => (_req: unknown, _res: unknown, next: () => void) => next(),
}))
vi.mock('../uploads/uploads.multer', () => ({
  upload: {
    single: () => (req: { file?: Record<string, unknown> }, _res: unknown, next: () => void) => {
      req.file = {
        buffer: Buffer.from('pdf'),
        originalname: 'candidate.pdf',
        mimetype: 'application/pdf',
        size: 3,
      }
      next()
    },
  },
}))
vi.mock('../../shared/lib/storage', () => ({ uploadFile: mocks.uploadFile }))
vi.mock('./hiring.service', () => ({ setCandidateResume: mocks.setCandidateResume }))
vi.mock('./hiring-resume-extraction.service', () => ({
  startResumeExtraction: mocks.startResumeExtraction,
}))

let server: http.Server
let base: string

beforeAll(async () => {
  mocks.uploadFile.mockResolvedValue({ storageKey: 'resumes/new.pdf' })
  mocks.setCandidateResume.mockResolvedValue({ id: 'candidate-1' })
  const { candidateResumeRouter } = await import('./hiring-resume.router')
  const app = express()
  app.use('/candidates/:id/resume', candidateResumeRouter)
  server = http.createServer(app)
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})

afterAll(async () => {
  if (server) await new Promise<void>((resolve) => server.close(() => resolve()))
})

it('passes CV metadata from upload without starting extraction', async () => {
  const response = await fetch(`${base}/candidates/candidate-1/resume`, { method: 'POST' })

  expect(response.status).toBe(200)
  expect(mocks.setCandidateResume).toHaveBeenCalledWith(
    'candidate-1',
    'resumes/new.pdf',
    'candidate.pdf',
    'application/pdf',
    3,
  )
  expect(mocks.startResumeExtraction).not.toHaveBeenCalled()
})
