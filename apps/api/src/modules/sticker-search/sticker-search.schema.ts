import {
  giphyAttachSchema,
  giphySearchQuerySchema,
  giphyTrendingQuerySchema,
} from '../../shared/lib/giphy'

export const stickerSearchQuerySchema = giphySearchQuerySchema
export const stickerTrendingQuerySchema = giphyTrendingQuerySchema
export const stickerAttachSchema = giphyAttachSchema('Sticker')
