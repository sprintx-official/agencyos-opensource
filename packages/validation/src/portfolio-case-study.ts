import { z } from 'zod'

export const portfolioVisibilitySchema = z.enum(['PUBLIC', 'ANONYMOUS', 'PRIVATE'])

export const hexColorSchema = z
  .string()
  .trim()
  .regex(/^#[0-9a-fA-F]{6}$/, 'Use a hex colour like #C2000A')

const line = (max = 300) => z.string().trim().min(1).max(max)
const text = (max = 2_000) => z.string().trim().min(1).max(max)
const titled = z.object({ title: line(), body: text() }).strict()

/** Structured case-study sections. Mirrors PortfolioCaseStudy in @agencyos/types. */
export const portfolioCaseStudySchema = z
  .object({
    sector: z.string().trim().max(120).default(''),
    kind: z.string().trim().max(300).default(''),
    services: z.array(line(80)).max(12).default([]),
    about: z
      .object({ intro: z.string().trim().max(2_000), parts: z.array(titled).max(12) })
      .strict(),
    problem: z.array(titled).max(20),
    solution: z
      .array(
        z
          .object({
            title: line(),
            lead: z.string().trim().max(1_000),
            points: z.array(text(1_000)).max(20),
          })
          .strict(),
      )
      .max(12),
    results: z
      .array(z.object({ audience: line(), points: z.array(titled).max(20) }).strict())
      .max(12),
    challenges: z.array(z.object({ challenge: text(500), fix: text(1_000) }).strict()).max(20),
    stack: z
      .array(z.object({ group: line(120), items: z.array(line(120)).max(40) }).strict())
      .max(20),
    process: z
      .array(z.object({ step: line(120), items: z.array(line(200)).max(30) }).strict())
      .max(12),
    design: z
      .object({
        font: line(120),
        fontNote: z.string().trim().max(1_000),
        palette: z.array(z.object({ name: line(80), hex: hexColorSchema }).strict()).max(12),
        paletteNote: z.string().trim().max(1_000),
      })
      .strict()
      .optional(),
    quote: z
      .object({
        text: text(2_000),
        name: z.string().trim().max(120),
        role: z.string().trim().max(200),
        photoAssetId: z.string().uuid().optional(),
      })
      .strict()
      .optional(),
    next: z.array(z.string().uuid()).max(2).optional(),
  })
  .strict()

export const portfolioCaseStudyFields = {
  visibility: portfolioVisibilitySchema,
  anonymousName: z.string().trim().max(200),
  tagline: z.string().trim().max(500),
  accentColor: hexColorSchema.nullable(),
  heroBg: hexColorSchema.nullable(),
  caseStudy: portfolioCaseStudySchema.nullable(),
}

export const reorderPortfolioGallerySchema = z
  .object({
    assetIds: z
      .array(z.string().uuid())
      .min(1)
      .max(60)
      .refine((ids) => new Set(ids).size === ids.length, 'Duplicate asset id'),
  })
  .strict()

export const updatePortfolioAssetSchema = z
  .object({ altText: z.string().trim().min(1).max(500) })
  .strict()

export const portfolioAssetIdParamSchema = z
  .object({ id: z.string().uuid(), assetId: z.string().uuid() })
  .strict()

export const publicPortfolioSlugParamSchema = z
  .object({
    slug: z
      .string()
      .trim()
      .min(1)
      .max(260)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  })
  .strict()
