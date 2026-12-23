import {
  giphyAttachSchema,
  giphySearchQuerySchema,
  giphyTrendingQuerySchema,
} from '../../shared/lib/giphy'

export const gifSearchQuerySchema = giphySearchQuerySchema
export const gifTrendingQuerySchema = giphyTrendingQuerySchema
export const gifAttachSchema = giphyAttachSchema('Giphy')
