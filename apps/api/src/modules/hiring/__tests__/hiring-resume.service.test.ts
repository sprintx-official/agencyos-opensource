import { beforeEach, describe, expect, it, vi } from 'vitest'

const candidate = vi.hoisted(() => ({ findFirst: vi.fn() }))
const storage = vi.hoisted(() => ({ send: vi.fn() }))

vi.mock('../../../shared/lib/prisma', () => ({
  prisma: { candidate },
}))

vi.mock('../../../shared/lib/storage', () => ({
  R2_BUCKET: 'agencyos-test',
  s3: { send: storage.send },
}))

import { getCandidateResume } from '../hiring-resume.service'

beforeEach(() => {
  vi.clearAllMocks()
  candidate.findFirst.mockResolvedValue({
    resumeStorageKey: 'resumes/candidate.pdf',
    resumeFileName: 'Candidate Resume.pdf',
  })
  storage.send.mockResolvedValue({
    Body: {
      transformToByteArray: vi.fn().mockResolvedValue(Uint8Array.from([37, 80, 68, 70])),
    },
    ContentType: 'application/pdf',
  })
})

describe('getCandidateResume', () => {
  it('returns private resume bytes for an assigned viewer', async () => {
    const result = await getCandidateResume('candidate-1', {
      userId: 'builder-1',
      role: 'BUILDER',
    })

    expect(candidate.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'candidate-1',
        stageInterviewers: { some: { userId: 'builder-1' } },
      },
      select: { resumeStorageKey: true, resumeFileName: true },
    })
    expect(storage.send.mock.calls[0][0].input).toEqual({
      Bucket: 'agencyos-test',
      Key: 'resumes/candidate.pdf',
    })
    expect(result).toEqual({
      bytes: Uint8Array.from([37, 80, 68, 70]),
      mimeType: 'application/pdf',
      fileName: 'Candidate Resume.pdf',
    })
  })

  it('does not require an assignment for a manager', async () => {
    await getCandidateResume('candidate-1', { userId: 'owner-1', role: 'OWNER' })

    expect(candidate.findFirst).toHaveBeenCalledWith({
      where: { id: 'candidate-1' },
      select: { resumeStorageKey: true, resumeFileName: true },
    })
  })

  it('does not read storage when the candidate is inaccessible', async () => {
    candidate.findFirst.mockResolvedValue(null)

    await expect(
      getCandidateResume('candidate-1', { userId: 'builder-1', role: 'BUILDER' }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND', message: 'Resume not found' })
    expect(storage.send).not.toHaveBeenCalled()
  })

  it('does not read storage when the candidate has no resume', async () => {
    candidate.findFirst.mockResolvedValue({ resumeStorageKey: null, resumeFileName: null })

    await expect(
      getCandidateResume('candidate-1', { userId: 'owner-1', role: 'OWNER' }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND', message: 'Resume not found' })
    expect(storage.send).not.toHaveBeenCalled()
  })
})
