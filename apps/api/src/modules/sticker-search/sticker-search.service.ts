import {
  attachExternalImage,
  searchGiphy,
  trendingGiphy,
  type GiphyAttachInput,
  type GiphyAttachment,
  type GiphyResult,
} from '../../shared/lib/giphy'

const STICKER_STORAGE_PREFIX = 'sticker:'

export function isStickerAttachment(storageKey: string): boolean {
  return storageKey.startsWith(STICKER_STORAGE_PREFIX)
}

export const searchStickers = (q: string, limit: number, offset: number): Promise<GiphyResult[]> =>
  searchGiphy('stickers', q, limit, offset)

export const trendingStickers = (limit: number, offset: number): Promise<GiphyResult[]> =>
  trendingGiphy('stickers', limit, offset)

export const attachStickerAsAttachment = (
  userId: string,
  input: GiphyAttachInput,
): Promise<GiphyAttachment> => attachExternalImage(userId, input, STICKER_STORAGE_PREFIX, 'sticker')
