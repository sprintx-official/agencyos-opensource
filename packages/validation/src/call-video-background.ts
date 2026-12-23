import { z } from 'zod'
import { CALL_VIDEO_BACKGROUND_BLUR_RADII } from '@agencyos/types'

export const callVideoBackgroundPreferenceSchema = z.discriminatedUnion('mode', [
  z.object({ version: z.literal(1), mode: z.literal('none') }),
  z.object({
    version: z.literal(1),
    mode: z.literal('blur'),
    blurRadius: z.union([
      z.literal(CALL_VIDEO_BACKGROUND_BLUR_RADII[0]),
      z.literal(CALL_VIDEO_BACKGROUND_BLUR_RADII[1]),
      z.literal(CALL_VIDEO_BACKGROUND_BLUR_RADII[2]),
    ]),
  }),
])

export const updateCallVideoBackgroundPreferenceSchema = z.object({
  preference: callVideoBackgroundPreferenceSchema,
})
