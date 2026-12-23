import express from 'express'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => {
  class ResumeFillUnavailableError extends Error {}
  return {
    ResumeFillUnavailableError,
    getExtraction: vi.fn(),
    startExtraction: vi.fn(),
    enqueueFill: vi.fn(),
    getFill: vi.fn(),
    extractorConfigured: vi.fn(),
  }
})

vi.mock('./hiring-resume.service', () => ({ getCandidateResume: vi.fn() }))
vi.mock('./hiring-resume-extraction.service', () => ({
  getResumeExtraction: mocks.getExtraction,
  startResumeExtraction: mocks.startExtraction,
}))
vi.mock('./hiring-resume-fill.service', () => ({
  enqueueCandidateResumeFill: mocks.enqueueFill,
  getCandidateResumeFill: mocks.getFill,
  ResumeFillUnavailableError: mocks.ResumeFillUnavailableError,
}))
vi.mock('../file-intelligence/worker-outcome', () => ({
  isExtractorConfigured: mocks.extractorConfigured,
}))
vi.mock('./hiring.access', () => ({
  requireTeam: (_req: unknown, _res: unknown, next: () => void) => next(),
  requireManager: (
    req: {
      headers: Record<string, string | undefined>
      user?: { userId: string; role: string }
    },
    res: { status: (status: number) => { json: (body: unknown) => void } },
    next: () => void,
  ) => {
    const role = req.headers['x-role'] ?? 'OWNER'
    if (role === 'BUILDER') {
      res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Forbidden' } })
      return
    }
    req.user = { userId: 'user-1', role }
    next()
  },
  viewerOf: vi.fn(),
  handleHiringError: vi.fn(() => false),
}))
vi.mock('../../shared/middleware/validate', () => ({
  validate: () => (_req: unknown, _res: unknown, next: () => void) => next(),
}))
vi.mock('../uploads/uploads.multer', () => ({
  upload: { single: () => (_req: unknown, _res: unknown, next: () => void) => next() },
}))
vi.mock('../../shared/lib/storage', () => ({ uploadFile: vi.fn() }))
vi.mock('./hiring.service', () => ({ setCandidateResume: vi.fn() }))

let server: http.Server
let base: string
const jobId = '22222222-2222-4222-8222-222222222222'
const requestId = '33333333-3333-4333-8333-333333333333'

beforeAll(async () => {
  const { candidateResumeRouter } = await import('./hiring-resume.router')
  const app = express()
  app.use(express.json())
  app.use('/candidates/:id/resume', candidateResumeRouter)
  server = http.createServer(app)
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})

afterAll(async () => {
  if (server) await new Promise<void>((resolve) => server.close(() => resolve()))
})

beforeEach(() => {
  vi.clearAllMocks()
  mocks.extractorConfigured.mockReturnValue(true)
  mocks.getExtraction.mockResolvedValue({
    status: 'NOT_STARTED',
    errorMessage: null,
    extractedAt: null,
  })
  mocks.startExtraction.mockResolvedValue({
    status: 'PENDING',
    errorMessage: null,
    extractedAt: null,
  })
  mocks.enqueueFill.mockResolvedValue({ jobId, status: 'PENDING' })
  mocks.getFill.mockResolvedValue({ jobId, status: 'COMPLETED', fill: { name: 'Ada' } })
})

describe('candidate resume actions', () => {
  it('queues extraction only through the explicit manager action', async () => {
    const response = await fetch(`${base}/candidates/candidate-1/resume/extraction`, {
      method: 'POST',
      headers: { 'x-role': 'HR' },
    })
    expect(response.status).toBe(202)
    expect(mocks.startExtraction).toHaveBeenCalledWith('candidate-1')
  })

  it('blocks non-managers and reports missing extractor configuration', async () => {
    const forbidden = await fetch(`${base}/candidates/candidate-1/resume/extraction`, {
      method: 'POST',
      headers: { 'x-role': 'BUILDER' },
    })
    expect(forbidden.status).toBe(403)

    mocks.extractorConfigured.mockReturnValue(false)
    const unavailable = await fetch(`${base}/candidates/candidate-1/resume/extraction`, {
      method: 'POST',
      headers: { 'x-role': 'HR' },
    })
    expect(unavailable.status).toBe(503)
  })

  it('queues form fill and returns a polling job', async () => {
    const response = await fetch(`${base}/candidates/candidate-1/resume/fill`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-role': 'OWNER' },
      body: JSON.stringify({ requestId }),
    })
    expect(response.status).toBe(202)
    expect(await response.json()).toEqual({ data: { jobId, status: 'PENDING' } })
    expect(mocks.enqueueFill).toHaveBeenCalledWith('candidate-1', 'user-1', requestId)
  })

  it('returns 503 when AI is not configured', async () => {
    mocks.enqueueFill.mockRejectedValue(new mocks.ResumeFillUnavailableError('reconnect'))
    const response = await fetch(`${base}/candidates/candidate-1/resume/fill`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-role': 'OWNER' },
      body: JSON.stringify({ requestId }),
    })
    expect(response.status).toBe(503)
    expect(await response.json()).toEqual({
      error: {
        code: 'SERVICE_UNAVAILABLE',
        message: 'AI form fill is not configured.',
      },
    })
  })

  it('polls completed form values without updating the candidate', async () => {
    const response = await fetch(`${base}/candidates/candidate-1/resume/fill/${jobId}`, {
      headers: { 'x-role': 'OWNER' },
    })
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      data: { jobId, status: 'COMPLETED', fill: { name: 'Ada' } },
    })
    expect(mocks.getFill).toHaveBeenCalledWith('candidate-1', jobId)
  })

  it('blocks non-managers from form fill routes', async () => {
    const response = await fetch(`${base}/candidates/candidate-1/resume/fill/${jobId}`, {
      headers: { 'x-role': 'BUILDER' },
    })
    expect(response.status).toBe(403)
  })
})
