import { Router, type Response } from 'express'
import {
  bulkDismissCareersEmailCandidatesSchema,
  bulkImportCareersEmailCandidatesSchema,
  careersEmailAttachmentRequestSchema,
  importCareersEmailCandidateSchema,
} from '@agencyos/validation'
import type { AuthRequest } from '../../shared/middleware/auth'
import { validate } from '../../shared/middleware/validate'
import { logger } from '../../shared/lib/logger'
import { requireManager } from './hiring.access'
import { bulkImportCareersEmailCandidates } from './careers-email-bulk.service'
import {
  CareersEmailError,
  dismissCareersEmailCandidates,
  getCareersEmailAttachment,
  getCareersEmailIntegration,
  importCareersEmailCandidate,
  listCareersEmailCandidates,
} from './careers-email.service'

const STATUS_BY_CODE = {
  NOT_CONFIGURED: 503,
  GRAPH_UNAVAILABLE: 502,
  NOT_FOUND: 404,
  INVALID_ATTACHMENT: 422,
  CONFLICT: 409,
} as const

function handleError(error: unknown, response: Response, operation: string): void {
  if (error instanceof CareersEmailError) {
    response.status(STATUS_BY_CODE[error.code]).json({
      error: {
        code: error.code,
        message: error.message,
        ...(error.candidateId ? { candidateId: error.candidateId } : {}),
      },
    })
    return
  }
  logger.error({ err: error, operation }, 'careers email request failed')
  response.status(500).json({
    error: { code: 'INTERNAL_ERROR', message: 'Careers email request failed' },
  })
}

export const careersEmailRouter = Router()
careersEmailRouter.use(requireManager)

careersEmailRouter.get('/status', (_request, response) => {
  response.json({ data: getCareersEmailIntegration() })
})

careersEmailRouter.get('/messages', async (_request, response) => {
  try {
    response.json({ data: await listCareersEmailCandidates() })
  } catch (error) {
    handleError(error, response, 'list')
  }
})

careersEmailRouter.post(
  '/preview',
  validate(careersEmailAttachmentRequestSchema),
  async (request: AuthRequest, response: Response) => {
    try {
      const attachment = await getCareersEmailAttachment(request.body)
      response.setHeader('Content-Type', attachment.mimeType)
      response.setHeader('Content-Length', String(attachment.bytes.length))
      response.setHeader(
        'Content-Disposition',
        `inline; filename*=UTF-8''${encodeURIComponent(attachment.fileName)}`,
      )
      response.send(attachment.bytes)
    } catch (error) {
      handleError(error, response, 'preview')
    }
  },
)

careersEmailRouter.post(
  '/dismiss/bulk',
  validate(bulkDismissCareersEmailCandidatesSchema),
  async (request: AuthRequest, response: Response) => {
    try {
      response.json({
        data: await dismissCareersEmailCandidates(request.user!.userId, request.body.messageIds),
      })
    } catch (error) {
      handleError(error, response, 'bulk-dismiss')
    }
  },
)

careersEmailRouter.post(
  '/import/bulk',
  validate(bulkImportCareersEmailCandidatesSchema),
  async (request: AuthRequest, response: Response) => {
    try {
      response.json({
        data: await bulkImportCareersEmailCandidates(request.user!.userId, request.body.items),
      })
    } catch (error) {
      handleError(error, response, 'bulk-import')
    }
  },
)

careersEmailRouter.post(
  '/import',
  validate(importCareersEmailCandidateSchema),
  async (request: AuthRequest, response: Response) => {
    try {
      const candidate = await importCareersEmailCandidate(request.user!.userId, request.body)
      response.status(201).json({ data: candidate })
    } catch (error) {
      handleError(error, response, 'import')
    }
  },
)
