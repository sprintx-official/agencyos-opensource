import { createHash } from 'node:crypto'
import { DeleteObjectCommand } from '@aws-sdk/client-s3'
import type { PortfolioAssetRole } from '@prisma/client'
import { PORTFOLIO_IMAGE_ROLES_REQUIRING_ALT } from '@agencyos/validation'
import { prisma } from '../../shared/lib/prisma'
import { logger } from '../../shared/lib/logger'
import { R2_BUCKET, s3, uploadFile } from '../../shared/lib/storage'
import { enqueueAttachmentExtraction } from '../file-intelligence/worker'
import { PortfolioServiceError } from './portfolio.service'
import { requestWebsiteRebuild } from '../../shared/lib/website-rebuild'

interface PortfolioUpload {
  buffer: Buffer
  originalname: string
  mimetype: string
  size: number
}

interface StoredAsset {
  id: string
  attachmentId?: string
}

interface PreviousAsset {
  attachmentId: string
  attachment: { storageKey: string }
}

interface AssetDependencies {
  database: {
    portfolioEntry: {
      findUnique(args: unknown): Promise<{ id: string; status?: string } | null>
    }
    attachment: { delete(args: unknown): Promise<unknown> }
    $transaction(
      operation: (tx: {
        portfolioAsset: {
          findUnique(args: unknown): Promise<PreviousAsset | null>
          findFirst(args: unknown): Promise<{ position: number } | null>
          upsert(args: unknown): Promise<StoredAsset>
          create(args: unknown): Promise<StoredAsset>
        }
        attachment: { create(args: unknown): Promise<{ id: string }> }
      }) => Promise<{ asset: StoredAsset; old: PreviousAsset | null }>,
    ): Promise<{ asset: StoredAsset; old: PreviousAsset | null }>
  }
  upload(
    buffer: Buffer,
    name: string,
    mimeType: string,
    folder: string,
  ): Promise<{ storageKey: string; storageUrl: string }>
  removeObject(storageKey: string): Promise<void>
  enqueueExtraction(args: {
    attachmentId: string
    storageKey: string
    mimeType: string
    fileName: string
    fileSize: number
  }): Promise<void>
}

const defaultDependencies: AssetDependencies = {
  database: prisma as unknown as AssetDependencies['database'],
  upload: uploadFile,
  removeObject: async (storageKey) => {
    await s3.send(new DeleteObjectCommand({ Bucket: R2_BUCKET, Key: storageKey }))
  },
  enqueueExtraction: enqueueAttachmentExtraction,
}

const IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml'])
const IMAGE_LIMIT = 20 * 1024 * 1024
const CASE_STUDY_LIMIT = 100 * 1024 * 1024

const ALT_REQUIRED = new Set<string>(PORTFOLIO_IMAGE_ROLES_REQUIRING_ALT)

function validateFile(role: PortfolioAssetRole, file: PortfolioUpload, altText: string | null) {
  if (ALT_REQUIRED.has(role) && !altText?.trim()) {
    throw new PortfolioServiceError('VALIDATION', `Alt text is required for ${role}`)
  }
  const caseStudy = role === 'CASE_STUDY'
  const allowed =
    IMAGE_TYPES.has(file.mimetype) || (caseStudy && file.mimetype === 'application/pdf')
  if (!allowed) {
    throw new PortfolioServiceError('VALIDATION', `Unsupported file type for ${role}`)
  }
  const limit = caseStudy ? CASE_STUDY_LIMIT : IMAGE_LIMIT
  if (file.size <= 0 || file.size > limit) {
    throw new PortfolioServiceError('VALIDATION', `File size is invalid for ${role}`)
  }
}

function fileType(mimeType: string): 'IMAGE' | 'DOCUMENT' {
  return mimeType.startsWith('image/') ? 'IMAGE' : 'DOCUMENT'
}

export async function replacePortfolioAsset(
  actorId: string,
  portfolioId: string,
  role: PortfolioAssetRole,
  file: PortfolioUpload,
  altText: string | null,
  dependencies: AssetDependencies = defaultDependencies,
) {
  validateFile(role, file, altText)
  const entry = await dependencies.database.portfolioEntry.findUnique({
    where: { id: portfolioId },
    select: { id: true, status: true },
  })
  if (!entry) throw new PortfolioServiceError('NOT_FOUND', 'Portfolio entry not found')

  const checksumSha256 = createHash('sha256').update(file.buffer).digest('hex')
  const uploaded = await dependencies.upload(
    file.buffer,
    file.originalname,
    file.mimetype,
    `portfolio/${portfolioId}/${role.toLocaleLowerCase()}`,
  )

  let committed: { asset: StoredAsset; old: PreviousAsset | null }
  try {
    committed = await dependencies.database.$transaction(async (tx) => {
      const attachment = await tx.attachment.create({
        data: {
          fileName: file.originalname,
          fileSize: file.size,
          mimeType: file.mimetype,
          storageKey: uploaded.storageKey,
          storageUrl: uploaded.storageUrl,
          uploadedById: actorId,
          fileType: fileType(file.mimetype),
        },
        select: { id: true },
      })
      if (role === 'GALLERY') {
        const last = await tx.portfolioAsset.findFirst({
          where: { portfolioId, role },
          orderBy: { position: 'desc' },
          select: { position: true },
        })
        const asset = await tx.portfolioAsset.create({
          data: {
            portfolioId,
            attachmentId: attachment.id,
            role,
            position: last ? last.position + 1 : 0,
            checksumSha256,
            altText,
          },
        })
        return { asset: { ...asset, attachmentId: attachment.id }, old: null }
      }
      const where = { portfolioId_role_position: { portfolioId, role, position: 0 } }
      const old = await tx.portfolioAsset.findUnique({
        where,
        include: { attachment: { select: { storageKey: true } } },
      })
      const asset = await tx.portfolioAsset.upsert({
        where,
        create: {
          portfolioId,
          attachmentId: attachment.id,
          role,
          position: 0,
          checksumSha256,
          altText,
          syncedContentAt: role === 'CASE_STUDY' ? new Date() : null,
        },
        update: {
          attachmentId: attachment.id,
          checksumSha256,
          altText,
          syncedContentAt: role === 'CASE_STUDY' ? new Date() : null,
          sourceCmsMediaId: null,
          sourceUrl: null,
        },
      })
      return { asset: { ...asset, attachmentId: attachment.id }, old }
    })
  } catch (error) {
    await dependencies.removeObject(uploaded.storageKey).catch((cleanupError) => {
      logger.warn(
        { err: cleanupError, storageKey: uploaded.storageKey },
        'portfolio upload rollback failed',
      )
    })
    throw error
  }

  if (role === 'CASE_STUDY') {
    await dependencies.enqueueExtraction({
      attachmentId: committed.asset.attachmentId ?? committed.asset.id,
      storageKey: uploaded.storageKey,
      mimeType: file.mimetype,
      fileName: file.originalname,
      fileSize: file.size,
    })
  }

  if (committed.old) {
    await dependencies.removeObject(committed.old.attachment.storageKey).catch((error) => {
      logger.warn(
        { err: error, storageKey: committed.old?.attachment.storageKey },
        'old portfolio object cleanup failed',
      )
    })
    await dependencies.database.attachment.delete({ where: { id: committed.old.attachmentId } })
  }

  // Cover images and case-study PDFs are part of the public payload.
  if (entry.status === 'PUBLISHED') {
    requestWebsiteRebuild(`portfolio:asset:${portfolioId}`)
  }

  return committed.asset
}
