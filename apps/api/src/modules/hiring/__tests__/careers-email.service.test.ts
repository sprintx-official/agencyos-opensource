import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { GraphMessage } from '../careers-email.client'
import { DOCX_MIME, MAX_RESUME_BYTES, type GraphFileAttachment } from '../careers-email-attachments'

const listMessagesSince = vi.fn()
const getMessage = vi.fn()
const downloadAttachment = vi.fn()
const importFindMany = vi.fn()
const importFindUnique = vi.fn()
const dismissalFindMany = vi.fn()
const dismissalCreateMany = vi.fn()
const candidateCreate = vi.fn()
const importCreate = vi.fn()
const uploadFile = vi.fn()

const tx = {
  candidate: { create: (...args: unknown[]) => candidateCreate(...args) },
  hiringEmailImport: { create: (...args: unknown[]) => importCreate(...args) },
}

vi.mock('../careers-email.client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../careers-email.client')>()
  return {
    ...actual,
    isCareersEmailConfigured: () => true,
    careersEmailMailbox: () => 'careers@example.com',
    getCareersEmailClient: () => ({ listMessagesSince, getMessage, downloadAttachment }),
  }
})

vi.mock('../../../shared/lib/prisma', () => ({
  prisma: {
    hiringEmailImport: {
      findMany: (...args: unknown[]) => importFindMany(...args),
      findUnique: (...args: unknown[]) => importFindUnique(...args),
    },
    hiringEmailDismissal: {
      findMany: (...args: unknown[]) => dismissalFindMany(...args),
      createMany: (...args: unknown[]) => dismissalCreateMany(...args),
    },
    $transaction: (fn: (value: typeof tx) => unknown) => fn(tx),
  },
}))

vi.mock('../../../shared/lib/storage', () => ({
  uploadFile: (...args: unknown[]) => uploadFile(...args),
  getPresignedUrl: vi.fn(async (key: string) => `https://signed/${key}`),
}))

import {
  CareersEmailError,
  dismissCareersEmailCandidates,
  getCareersEmailAttachment,
  importCareersEmailCandidate,
  listCareersEmailCandidates,
} from '../careers-email.service'

function attachment(
  id: string,
  name: string,
  contentType = 'application/pdf',
  changes: Partial<GraphFileAttachment> = {},
): GraphFileAttachment {
  return {
    '@odata.type': '#microsoft.graph.fileAttachment',
    id,
    name,
    contentType,
    size: 1024,
    isInline: false,
    ...changes,
  }
}

function daysAgo(days: number): string {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString()
}

function message(changes: Partial<GraphMessage> = {}): GraphMessage {
  return {
    id: 'message-1',
    subject: 'Application for Acme',
    receivedDateTime: '2026-08-20T10:00:00.000Z',
    from: { emailAddress: { name: 'Ada Applicant', address: 'ada@example.com' } },
    body: { contentType: 'text', content: 'Please consider my application.' },
    attachments: [attachment('resume-1', 'Ada CV.pdf')],
    ...changes,
  }
}

const candidateRow = {
  id: 'candidate-1',
  name: 'Ada Applicant',
  email: 'ada@example.com',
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
  resumeStorageKey: 'resumes/generated.pdf',
  resumeFileName: 'Ada CV.pdf',
  applicationMessage: 'Please consider my application.',
  applicationEmailSubject: 'Application for Acme',
  applicationEmailReceivedAt: new Date('2026-08-20T10:00:00.000Z'),
  loomLink: null,
  hrRemarks: null,
  interviewerRemarks: null,
  status: 'NEW_APPLICANTS',
  deletedAt: null,
  createdById: 'hr-1',
  createdBy: { firstName: 'Hira', lastName: 'Recruiter' },
  createdAt: new Date('2026-08-27T12:00:00.000Z'),
  updatedAt: new Date('2026-08-27T12:00:00.000Z'),
}

describe('careers email service', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    importFindMany.mockResolvedValue([])
    importFindUnique.mockResolvedValue(null)
    dismissalFindMany.mockResolvedValue([])
    dismissalCreateMany.mockResolvedValue({ count: 0 })
    downloadAttachment.mockResolvedValue(Buffer.from('resume-bytes'))
    uploadFile.mockResolvedValue({
      storageKey: 'resumes/generated.pdf',
      storageUrl: 'resumes/generated.pdf',
    })
    candidateCreate.mockResolvedValue(candidateRow)
    importCreate.mockResolvedValue({ id: 'import-1' })
  })

  it('lists one newest-first row per eligible unimported message from the last 30 days', async () => {
    const imported = message({ id: 'imported-message' })
    const invalidSender = message({
      id: 'invalid-sender',
      from: { emailAddress: { name: 'No Address', address: 'not-an-email' } },
    })
    const noResume = message({
      id: 'no-resume',
      attachments: [attachment('image', 'photo.png', 'image/png')],
    })
    const older = message({
      id: 'older',
      receivedDateTime: '2026-08-01T10:00:00.000Z',
      from: { emailAddress: { name: 'Grace Applicant', address: 'grace@example.com' } },
      subject: 'Backend role',
    })
    const newer = message({
      id: 'newer',
      receivedDateTime: '2026-08-25T10:00:00.000Z',
      attachments: [
        attachment('portfolio', 'portfolio.pdf'),
        attachment('cv', 'ada_cv.docx', DOCX_MIME),
      ],
    })
    listMessagesSince.mockResolvedValue([older, imported, invalidSender, noResume, newer])
    importFindMany.mockResolvedValue([{ microsoftMessageId: 'imported-message' }])

    const result = await listCareersEmailCandidates(new Date('2026-08-27T12:00:00.000Z'))

    expect(listMessagesSince).toHaveBeenCalledWith(new Date('2026-07-28T12:00:00.000Z'))
    expect(result.map((row) => row.messageId)).toEqual(['newer', 'older'])
    expect(result[0]).toMatchObject({
      proposedName: 'Ada Applicant',
      senderEmail: 'ada@example.com',
      defaultAttachmentId: 'cv',
    })
  })

  it('excludes dismissed messages and keeps only the newest direct duplicate', async () => {
    const shared = {
      from: { emailAddress: { name: 'Ada Applicant', address: 'ADA@example.com' } },
      subject: 'RE: Application for Acme',
    }
    listMessagesSince.mockResolvedValue([
      message({ id: 'dismissed-message' }),
      message({ id: 'older-duplicate', receivedDateTime: '2026-08-24T10:00:00.000Z', ...shared }),
      message({ id: 'newest', receivedDateTime: '2026-08-25T10:00:00.000Z', ...shared }),
    ])
    dismissalFindMany.mockResolvedValue([{ microsoftMessageId: 'dismissed-message' }])

    const result = await listCareersEmailCandidates(new Date('2026-08-27T12:00:00.000Z'))

    expect(result.map((value) => value.messageId)).toEqual(['newest'])
  })

  it('dismisses the selected canonical row and its direct duplicates without downloading files', async () => {
    const shared = {
      from: { emailAddress: { name: 'Ada Applicant', address: 'ada@example.com' } },
      subject: 'Application for Acme',
    }
    listMessagesSince.mockResolvedValue([
      message({ id: 'older-duplicate', receivedDateTime: daysAgo(2), ...shared }),
      message({ id: 'newest', receivedDateTime: daysAgo(1), ...shared }),
    ])

    const result = await dismissCareersEmailCandidates('hr-1', ['newest'])

    expect(dismissalCreateMany).toHaveBeenCalledWith({
      data: [
        { microsoftMessageId: 'newest', dismissedById: 'hr-1' },
        { microsoftMessageId: 'older-duplicate', dismissedById: 'hr-1' },
      ],
      skipDuplicates: true,
    })
    expect(result).toEqual({ dismissedMessageIds: ['newest', 'older-duplicate'] })
    expect(getMessage).not.toHaveBeenCalled()
    expect(downloadAttachment).not.toHaveBeenCalled()
  })

  it('revalidates the authoritative message before downloading a preview', async () => {
    getMessage.mockResolvedValue(message())

    const result = await getCareersEmailAttachment({
      messageId: 'message-1',
      attachmentId: 'resume-1',
    })

    expect(result).toEqual({
      bytes: Buffer.from('resume-bytes'),
      fileName: 'Ada CV.pdf',
      mimeType: 'application/pdf',
      size: 12,
    })
  })

  it('rejects an ineligible selected attachment before downloading bytes', async () => {
    getMessage.mockResolvedValue(
      message({
        attachments: [attachment('inline', 'resume.pdf', 'application/pdf', { isInline: true })],
      }),
    )

    await expect(
      getCareersEmailAttachment({ messageId: 'message-1', attachmentId: 'inline' }),
    ).rejects.toMatchObject({ code: 'INVALID_ATTACHMENT' })
    expect(downloadAttachment).not.toHaveBeenCalled()
  })

  it('rejects downloaded bytes that exceed the resume size limit', async () => {
    getMessage.mockResolvedValue(message())
    downloadAttachment.mockResolvedValue({ length: MAX_RESUME_BYTES + 1 } as Buffer)

    await expect(
      getCareersEmailAttachment({ messageId: 'message-1', attachmentId: 'resume-1' }),
    ).rejects.toMatchObject({ code: 'INVALID_ATTACHMENT' })
  })

  it('creates the candidate and durable import receipt from authoritative email data', async () => {
    getMessage.mockResolvedValue(
      message({ body: { contentType: 'text', content: `  ${'x'.repeat(20_005)}\u0000  ` } }),
    )

    const result = await importCareersEmailCandidate('hr-1', {
      messageId: 'message-1',
      attachmentId: 'resume-1',
      name: 'Ada Applicant',
    })

    expect(uploadFile).toHaveBeenCalledWith(
      Buffer.from('resume-bytes'),
      'Ada CV.pdf',
      'application/pdf',
      'resumes',
    )
    expect(candidateCreate.mock.calls[0]?.[0]?.data).toMatchObject({
      name: 'Ada Applicant',
      email: 'ada@example.com',
      applicationMessage: 'x'.repeat(20_000),
      applicationEmailSubject: 'Application for Acme',
      applicationEmailReceivedAt: new Date('2026-08-20T10:00:00.000Z'),
      resumeStorageKey: 'resumes/generated.pdf',
      resumeFileName: 'Ada CV.pdf',
      createdById: 'hr-1',
    })
    expect(importCreate.mock.calls[0]?.[0]?.data).toEqual({
      microsoftMessageId: 'message-1',
      microsoftAttachmentId: 'resume-1',
      attachmentFileName: 'Ada CV.pdf',
      candidateId: 'candidate-1',
      importedById: 'hr-1',
    })
    expect(result.id).toBe('candidate-1')
  })

  it('short-circuits an already imported message before Graph or R2 work', async () => {
    importFindUnique.mockResolvedValue({ candidateId: 'existing-candidate' })

    const error = await importCareersEmailCandidate('hr-1', {
      messageId: 'message-1',
      attachmentId: 'resume-1',
      name: 'Ada Applicant',
    }).catch((value) => value)

    expect(error).toBeInstanceOf(CareersEmailError)
    expect(error).toMatchObject({ code: 'CONFLICT', candidateId: 'existing-candidate' })
    expect(getMessage).not.toHaveBeenCalled()
    expect(uploadFile).not.toHaveBeenCalled()
  })

  it('maps a concurrent unique conflict to the winning candidate', async () => {
    getMessage.mockResolvedValue(message())
    importCreate.mockRejectedValue({ code: 'P2002' })
    importFindUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ candidateId: 'winning-candidate' })

    await expect(
      importCareersEmailCandidate('hr-1', {
        messageId: 'message-1',
        attachmentId: 'resume-1',
        name: 'Ada Applicant',
      }),
    ).rejects.toMatchObject({ code: 'CONFLICT', candidateId: 'winning-candidate' })
  })
})
