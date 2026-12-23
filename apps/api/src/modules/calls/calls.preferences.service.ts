import type { Prisma } from '@prisma/client'
import type { CallVideoBackgroundPreference } from '@agencyos/types'
import { callVideoBackgroundPreferenceSchema } from '@agencyos/validation'
import { prisma } from '../../shared/lib/prisma'

const CALL_VIDEO_BACKGROUND_VIEW_KEY = 'calls.video-background'

export async function getCallVideoBackgroundPreference(
  userId: string,
): Promise<CallVideoBackgroundPreference | null> {
  const row = await prisma.userViewPreference.findUnique({
    where: {
      userId_viewKey: { userId, viewKey: CALL_VIDEO_BACKGROUND_VIEW_KEY },
    },
    select: { config: true },
  })
  const parsed = callVideoBackgroundPreferenceSchema.safeParse(row?.config)
  return parsed.success ? parsed.data : null
}

export async function saveCallVideoBackgroundPreference(
  userId: string,
  preference: CallVideoBackgroundPreference,
): Promise<CallVideoBackgroundPreference> {
  const config = preference as unknown as Prisma.InputJsonValue
  const row = await prisma.userViewPreference.upsert({
    where: {
      userId_viewKey: { userId, viewKey: CALL_VIDEO_BACKGROUND_VIEW_KEY },
    },
    update: { config },
    create: { userId, viewKey: CALL_VIDEO_BACKGROUND_VIEW_KEY, config },
    select: { config: true },
  })
  return callVideoBackgroundPreferenceSchema.parse(row.config)
}
