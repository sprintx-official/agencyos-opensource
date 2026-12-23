import {
  attachExternalImage,
  searchGiphy,
  trendingGiphy,
  type GiphyAttachInput,
  type GiphyAttachment,
  type GiphyResult,
} from '../../shared/lib/giphy'

const EXTERNAL_STORAGE_PREFIX = 'giphy:'

export function isExternalAttachment(storageKey: string): boolean {
  return storageKey.startsWith(EXTERNAL_STORAGE_PREFIX)
}

export const searchGifs = (q: string, limit: number, offset: number): Promise<GiphyResult[]> =>
  searchGiphy('gifs', q, limit, offset)

export const trendingGifs = (limit: number, offset: number): Promise<GiphyResult[]> =>
  trendingGiphy('gifs', limit, offset)

export const attachGiphyAsAttachment = (
  userId: string,
  input: GiphyAttachInput,
): Promise<GiphyAttachment> => attachExternalImage(userId, input, EXTERNAL_STORAGE_PREFIX, 'gif')
