import { z } from 'zod'
import { portfolioCaseStudyFields } from './portfolio-case-study'

export const portfolioStatusSchema = z.enum(['DRAFT', 'SCHEDULED', 'PUBLISHED', 'ARCHIVED'])
export const portfolioTermKindSchema = z.enum([
  'TAG',
  'CATEGORY',
  'PORTFOLIO_CATEGORY',
  'SERVICE',
  'TECHNOLOGY',
  'INDUSTRY',
])
export const portfolioAssetRoleSchema = z.enum([
  'COVER_IMAGE',
  'DARK_LOGO',
  'LIGHT_LOGO',
  'CASE_STUDY',
  'HERO_IMAGE',
  'GALLERY',
  'FEATURE',
  'UI_KIT',
  'QUOTE_PHOTO',
])

export const PORTFOLIO_IMAGE_ROLES_REQUIRING_ALT = [
  'HERO_IMAGE',
  'GALLERY',
  'FEATURE',
  'UI_KIT',
  'QUOTE_PHOTO',
] as const

const nullableUuid = z.string().uuid().nullable()
const portfolioUrl = z
  .string()
  .trim()
  .max(2_048)
  .refine((value) => {
    if (!value) return true
    try {
      const url = new URL(value)
      return url.protocol === 'https:' || url.protocol === 'http:'
    } catch {
      return false
    }
  }, 'Enter a valid HTTP or HTTPS URL')
  .transform((value) => value || null)
  .nullable()
  .optional()
const markdown = z.string().max(100_000)
const claimSchema = z
  .object({
    id: z.string().uuid().optional(),
    claim: z.string().trim().min(1).max(1_000),
    evidenceNote: z
      .string()
      .trim()
      .max(2_000)
      .optional()
      .transform((value) => value || undefined),
  })
  .strict()

function uniqueValues(values: string[]) {
  return new Set(values).size === values.length
}

const portfolioEntryFields = {
  upworkPortfolioUrl: portfolioUrl,
  fiverrPortfolioUrl: portfolioUrl,
  liveUrl: portfolioUrl,
  appStoreUrl: portfolioUrl,
  playStoreUrl: portfolioUrl,
  title: z.string().trim().min(1).max(200),
  slug: z
    .string()
    .trim()
    .min(1)
    .max(200)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  summary: z.string().trim().min(1).max(2_000),
  challenge: markdown,
  solution: markdown,
  outcomes: markdown,
  narrative: markdown,
  claims: z.array(claimSchema).max(50),
  termIds: z.array(z.string().uuid()).max(100).refine(uniqueValues, 'Duplicate taxonomy term'),
  accountId: nullableUuid,
  projectId: nullableUuid,
  status: portfolioStatusSchema,
  scheduledAt: z.string().datetime().nullable(),
  visibility: portfolioCaseStudyFields.visibility.default('ANONYMOUS'),
  anonymousName: portfolioCaseStudyFields.anonymousName.default(''),
  tagline: portfolioCaseStudyFields.tagline.default(''),
  accentColor: portfolioCaseStudyFields.accentColor.default(null),
  heroBg: portfolioCaseStudyFields.heroBg.default(null),
  caseStudy: portfolioCaseStudyFields.caseStudy.default(null),
}

function hasValidSchedule(value: { status?: string; scheduledAt?: string | null }) {
  return value.status !== 'SCHEDULED' || Boolean(value.scheduledAt)
}

export const createPortfolioEntrySchema = z
  .object(portfolioEntryFields)
  .strict()
  .refine(hasValidSchedule, { path: ['scheduledAt'], message: 'Scheduled time is required' })

export const updatePortfolioEntrySchema = z
  .object({
    expectedUpdatedAt: z.string().datetime(),
    upworkPortfolioUrl: portfolioUrl,
    fiverrPortfolioUrl: portfolioUrl,
    liveUrl: portfolioUrl,
    appStoreUrl: portfolioUrl,
    playStoreUrl: portfolioUrl,
    title: portfolioEntryFields.title.optional(),
    slug: portfolioEntryFields.slug.optional(),
    summary: portfolioEntryFields.summary.optional(),
    challenge: portfolioEntryFields.challenge.optional(),
    solution: portfolioEntryFields.solution.optional(),
    outcomes: portfolioEntryFields.outcomes.optional(),
    narrative: portfolioEntryFields.narrative.optional(),
    claims: portfolioEntryFields.claims.optional(),
    termIds: portfolioEntryFields.termIds.optional(),
    accountId: portfolioEntryFields.accountId.optional(),
    projectId: portfolioEntryFields.projectId.optional(),
    status: portfolioEntryFields.status.optional(),
    scheduledAt: portfolioEntryFields.scheduledAt.optional(),
    visibility: portfolioCaseStudyFields.visibility.optional(),
    anonymousName: portfolioCaseStudyFields.anonymousName.optional(),
    tagline: portfolioCaseStudyFields.tagline.optional(),
    accentColor: portfolioCaseStudyFields.accentColor.optional(),
    heroBg: portfolioCaseStudyFields.heroBg.optional(),
    caseStudy: portfolioCaseStudyFields.caseStudy.optional(),
    featured: z.boolean().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).some((key) => key !== 'expectedUpdatedAt'), {
    message: 'No fields to update',
  })
  .refine(hasValidSchedule, { path: ['scheduledAt'], message: 'Scheduled time is required' })

export const listPortfolioEntriesSchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(500).default(50),
    q: z.string().trim().max(160).optional(),
    status: portfolioStatusSchema.optional(),
    termId: z.string().uuid().optional(),
    featured: z.enum(['true', 'false']).optional(),
  })
  .strict()

export const reorderPortfolioEntriesSchema = z
  .object({
    entries: z
      .array(z.object({ id: z.string().uuid(), displayOrder: z.number().int().min(0) }).strict())
      .min(1)
      .max(500)
      .refine((entries) => uniqueValues(entries.map(({ id }) => id)), 'Duplicate portfolio id'),
  })
  .strict()

export const portfolioAssetUploadSchema = z
  .object({
    altText: z.string().trim().max(500).optional(),
  })
  .strict()

export const createPortfolioTermSchema = z
  .object({ kind: portfolioTermKindSchema, name: z.string().trim().min(1).max(100) })
  .strict()

export const portfolioEntryIdParamSchema = z.object({ id: z.string().uuid() }).strict()

export const portfolioAssetParamSchema = z
  .object({ id: z.string().uuid(), role: portfolioAssetRoleSchema })
  .strict()
