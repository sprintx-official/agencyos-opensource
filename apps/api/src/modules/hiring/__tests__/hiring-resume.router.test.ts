import express from 'express'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const resume = vi.hoisted(() => ({ get: vi.fn() }))

vi.mock('../hiring-resume.service', () => ({
  getCandidateResume: resume.get,
}))

vi.mock('../hiring.access', () => ({
  requireTeam: (
    req: { user?: { userId: string; role: string } },
    _res: unknown,
    next: () => void,
  ) => {
    req.user = { userId: 'builder-1', role: 'BUILDER' }
    next()
  },
  requireManager: (_req: unknown, _res: unknown, next: () => void) => next(),
  viewerOf: (req: { user: { userId: string; role: string } }) => req.user,
  handleHiringError: (
    error: { code?: string; message?: string },
    response: { status: (value: number) => { json: (value: unknown) => void } },
  ) => {
    if (error.code !== 'NOT_FOUND') return false
    response.status(404).json({
      error: { code: 'NOT_FOUND', message: error.message },
    })
    return true
  },
}))

vi.mock('../../../shared/middleware/validate', () => ({
  validate: () => (_req: unknown, _res: unknown, next: () => void) => next(),
}))

vi.mock('../../uploads/uploads.multer', () => ({
  upload: { single: () => (_req: unknown, _res: unknown, next: () => void) => next() },
}))

vi.mock('../../../shared/lib/storage', () => ({ uploadFile: vi.fn() }))
vi.mock('../hiring.service', () => ({ setCandidateResume: vi.fn() }))

let server: http.Server
let base: string

beforeAll(async () => {
  const { candidateResumeRouter } = await import('../hiring-resume.router')
  const app = express()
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
  resume.get.mockResolvedValue({
    bytes: Uint8Array.from([37, 80, 68, 70]),
    mimeType: 'application/pdf',
    fileName: 'Candidate Resume.pdf',
  })
})

describe('candidate resume router', () => {
  it('returns private inline resume bytes for an authorized viewer', async () => {
    const response = await fetch(`${base}/candidates/candidate-1/resume`)

    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toBe('application/pdf')
    expect(response.headers.get('content-disposition')).toBe(
      'inline; filename="Candidate Resume.pdf"',
    )
    expect(response.headers.get('content-length')).toBe('4')
    expect(response.headers.get('cache-control')).toBe('private, max-age=300')
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(Uint8Array.from([37, 80, 68, 70]))
    expect(resume.get).toHaveBeenCalledWith('candidate-1', {
      userId: 'builder-1',
      role: 'BUILDER',
    })
  })

  it('returns the hiring 404 shape when the resume is unavailable', async () => {
    resume.get.mockRejectedValue(
      Object.assign(new Error('Resume not found'), { code: 'NOT_FOUND' }),
    )

    const response = await fetch(`${base}/candidates/candidate-1/resume`)

    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({
      error: { code: 'NOT_FOUND', message: 'Resume not found' },
    })
  })
})
