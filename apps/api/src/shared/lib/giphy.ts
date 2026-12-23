import { z } from 'zod'
import { logger } from './logger'
import { prisma } from './prisma'

export type GiphyKind = 'gifs' | 'stickers'

export interface GiphyResult {
  id: string
  title: string
  preview: { url: string; width: number; height: number }
  full: { url: string; width: number; height: number }
}

export interface GiphyAttachment {
  fileId: string
  fileName: string
  fileSize: number
  mimeType: string
  fileType: 'IMAGE'
  previewUrl: string
}

interface GiphyImage {
  url: string
  width: string
  height: string
}

interface GiphyItem {
  id: string
  title: string
  images: {
    fixed_width?: GiphyImage
    fixed_width_downsampled?: GiphyImage
    original?: GiphyImage
  }
}

const GIPHY_BASE = 'https://api.giphy.com/v1'
const GIPHY_RATING = 'pg-13'

export const giphySearchQuerySchema = z.object({
  q: z.string().trim().min(1).max(100),
  limit: z.coerce.number().int().min(1).max(50).default(24),
  offset: z.coerce.number().int().min(0).max(4900).default(0),
})

export const giphyTrendingQuerySchema = giphySearchQuerySchema.omit({ q: true })

// Attachments serve storageUrl verbatim, so unlisted hosts would let users make others render arbitrary URLs.
function isGiphyHost(url: string): boolean {
  try {
    const h = new URL(url).hostname
    return h === 'giphy.com' || h.endsWith('.giphy.com')
  } catch {
    return false
  }
}

export const giphyAttachSchema = (idLabel: string) =>
  z.object({
    id: z
      .string()
      .min(1)
      .max(80)
      .regex(/^[a-zA-Z0-9]+$/, `${idLabel} IDs are alphanumeric`),
    title: z.string().max(200).optional().default(''),
    url: z
      .string()
      .url()
      .max(2000)
      .refine(isGiphyHost, { message: 'URL must be a giphy.com host' }),
    width: z.coerce.number().int().positive().max(8000),
    height: z.coerce.number().int().positive().max(8000),
  })

export type GiphyAttachInput = z.infer<ReturnType<typeof giphyAttachSchema>>

function normalize(item: GiphyItem): GiphyResult | null {
  const preview = item.images.fixed_width_downsampled ?? item.images.fixed_width
  const full = item.images.original
  if (!preview || !full) return null
  return {
    id: item.id,
    title: item.title || '',
    preview: {
      url: preview.url,
      width: Number(preview.width) || 200,
      height: Number(preview.height) || 200,
    },
    full: {
      url: full.url,
      width: Number(full.width) || 480,
      height: Number(full.height) || 480,
    },
  }
}

async function fetchGiphy(
  kind: GiphyKind,
  path: '/search' | '/trending',
  params: Record<string, string>,
): Promise<GiphyResult[]> {
  const apiKey = process.env.GIPHY_API_KEY
  if (!apiKey) {
    logger.warn(`GIPHY_API_KEY not set — returning empty ${kind} result`)
    return []
  }

  const url = new URL(`${GIPHY_BASE}/${kind}${path}`)
  url.searchParams.set('api_key', apiKey)
  url.searchParams.set('rating', GIPHY_RATING)
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v)

  const res = await fetch(url.toString())
  if (!res.ok) {
    logger.error({ status: res.status, path, kind }, 'Giphy API request failed')
    throw new Error(`Giphy API ${res.status}`)
  }

  const json = (await res.json()) as { data?: GiphyItem[] }
  return (json.data ?? []).map(normalize).filter((g): g is GiphyResult => g !== null)
}

export function searchGiphy(kind: GiphyKind, q: string, limit: number, offset: number) {
  return fetchGiphy(kind, '/search', { q, limit: String(limit), offset: String(offset) })
}

export function trendingGiphy(kind: GiphyKind, limit: number, offset: number) {
  return fetchGiphy(kind, '/trending', { limit: String(limit), offset: String(offset) })
}

export async function attachExternalImage(
  userId: string,
  input: GiphyAttachInput,
  storagePrefix: string,
  defaultTitle: string,
): Promise<GiphyAttachment> {
  const attachment = await prisma.attachment.create({
    data: {
      fileName: `${(input.title || defaultTitle).slice(0, 80)}.gif`,
      storageKey: `${storagePrefix}${input.id}`,
      storageUrl: input.url,
      mimeType: 'image/gif',
      fileSize: 0,
      fileType: 'IMAGE',
      uploadedById: userId,
    },
  })
  return {
    fileId: attachment.id,
    fileName: attachment.fileName,
    fileSize: attachment.fileSize,
    mimeType: attachment.mimeType,
    fileType: 'IMAGE',
    previewUrl: input.url,
  }
}
