import { randomUUID } from 'node:crypto'
import { basename, extname } from 'node:path'
import { Router, type Request, type Response, type NextFunction } from 'express'
import multer from 'multer'
import { z } from 'zod'
import { prisma } from '../../shared/lib/prisma'
import { badRequest, HttpError, notFound } from '../../shared/lib/http-error'
import { validate } from '../../shared/middleware/validate'

const MAX_BYTES = 10 * 1024 * 1024
const kindSchema = z.enum(['CNIC_FRONT', 'CNIC_BACK', 'ATTACHMENT'])
type Kind = z.infer<typeof kindSchema>
const employeeParams = z.object({ employeeId: z.uuid() })
const downloadParams = employeeParams.extend({ documentId: z.uuid() })
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_BYTES, files: 1, fields: 1, parts: 2 },
  defParamCharset: 'utf8',
}).single('file')

function uploadDocument(req: Request, res: Response, next: NextFunction) {
  upload(req, res, (error) => {
    if (error instanceof multer.MulterError) {
      next(
        error.code === 'LIMIT_FILE_SIZE'
          ? new HttpError(413, 'FILE_TOO_LARGE', 'Employee documents must be 10 MB or smaller')
          : badRequest('INVALID_UPLOAD', 'Upload one employee document at a time'),
      )
      return
    }
    next(error)
  })
}

function fileType(extension: string, data: Buffer): string | undefined {
  if (
    ['.jpg', '.jpeg'].includes(extension) &&
    data.subarray(0, 3).equals(Buffer.from([255, 216, 255]))
  ) {
    return 'image/jpeg'
  }
  if (
    extension === '.png' &&
    data.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  ) {
    return 'image/png'
  }
  if (
    extension === '.webp' &&
    data.toString('ascii', 0, 4) === 'RIFF' &&
    data.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return 'image/webp'
  }
  if (extension === '.pdf' && data.toString('ascii', 0, 5) === '%PDF-') return 'application/pdf'
  if (extension === '.docx' && data.subarray(0, 4).equals(Buffer.from([80, 75, 3, 4]))) {
    return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  }
}

async function requireEmployee(employeeId: string) {
  const employee = await prisma.employeeHrProfile.findUnique({
    where: { id: employeeId, user: { deletedAt: null } },
    select: { id: true },
  })
  if (!employee) throw notFound('Employee record not found')
}

const metadataFields = {
  id: true,
  slot: true,
  name: true,
  mimeType: true,
  byteSize: true,
  uploadedAt: true,
} as const

function documentMetadata({
  slot,
  ...fields
}: {
  id: string
  slot: string
  name: string
  mimeType: string
  byteSize: number
  uploadedAt: Date
}) {
  const kind: Kind = slot === 'CNIC_FRONT' || slot === 'CNIC_BACK' ? slot : 'ATTACHMENT'
  return { ...fields, kind }
}

export const employeeDocumentsRouter = Router()

employeeDocumentsRouter.get(
  '/:employeeId/documents',
  validate(employeeParams, 'params'),
  async (req, res) => {
    const employeeId = req.params.employeeId as string
    await requireEmployee(employeeId)
    const documents = await prisma.employeeDocument.findMany({
      where: { employeeId },
      select: metadataFields,
      orderBy: { uploadedAt: 'desc' },
    })
    res.set('Cache-Control', 'private, no-store').json({ data: documents.map(documentMetadata) })
  },
)

employeeDocumentsRouter.post(
  '/:employeeId/documents',
  validate(employeeParams, 'params'),
  uploadDocument,
  validate(z.object({ kind: kindSchema })),
  async (req, res) => {
    const employeeId = req.params.employeeId as string
    const kind = req.body.kind as Kind
    const file = req.file
    if (!file) throw badRequest('FILE_REQUIRED', 'Choose a file to upload')
    const originalName = basename(file.originalname)
    const extension = extname(originalName).toLowerCase()
    const mimeType = fileType(extension, file.buffer)
    if (!mimeType || (kind !== 'ATTACHMENT' && !mimeType.startsWith('image/'))) {
      throw badRequest(
        'UNSUPPORTED_FILE',
        kind === 'ATTACHMENT'
          ? 'Choose a PDF, Word document, JPEG, PNG, or WebP file'
          : 'Choose a JPEG, PNG, or WebP image',
      )
    }
    await requireEmployee(employeeId)
    const slot = kind === 'ATTACHMENT' ? randomUUID() : kind
    const name =
      (
        originalName
          .slice(0, -extension.length)
          .replace(/[^\p{L}\p{N} ._()-]/gu, '_')
          .trim() || 'Document'
      ).slice(0, 172) + extension
    const fields = { name, mimeType, byteSize: file.size, content: new Uint8Array(file.buffer) }
    const saved = await prisma.employeeDocument.upsert({
      where: { employeeId_slot: { employeeId, slot } },
      create: { employeeId, slot, ...fields },
      update: { ...fields, uploadedAt: new Date() },
      select: metadataFields,
    })
    res
      .status(201)
      .set('Cache-Control', 'private, no-store')
      .json({ data: documentMetadata(saved) })
  },
)

employeeDocumentsRouter.get(
  '/:employeeId/documents/:documentId/content',
  validate(downloadParams, 'params'),
  async (req, res) => {
    const document = await prisma.employeeDocument.findFirst({
      where: {
        id: req.params.documentId as string,
        employeeId: req.params.employeeId as string,
        employee: { user: { deletedAt: null } },
      },
      select: { name: true, mimeType: true, content: true },
    })
    if (!document) throw notFound('Employee document not found')
    res
      .attachment(document.name)
      .type(document.mimeType)
      .set({ 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' })
      .send(Buffer.from(document.content))
  },
)
