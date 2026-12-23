import { z } from 'zod'

export const externalMeetingLinkSchema = z
  .object({
    platform: z.enum(['ZOOM', 'GOOGLE_MEET', 'TEAMS']),
    meetingLink: z.string().trim().max(4096).url(),
  })
  .superRefine(({ platform, meetingLink }, ctx) => {
    const url = new URL(meetingLink)
    const safe =
      url.protocol === 'https:' && !url.username && !url.password && !url.port && !url.hash
    const zoom =
      (url.hostname === 'zoom.us' || url.hostname.endsWith('.zoom.us')) &&
      /^\/(j|wc\/join)\/\d+\/?$/.test(url.pathname)
    const meet =
      url.hostname === 'meet.google.com' && /^\/[a-z]{3}-[a-z]{4}-[a-z]{3}\/?$/.test(url.pathname)
    const teams =
      ['teams.microsoft.com', 'teams.live.com', 'teams.cloud.microsoft'].includes(url.hostname) &&
      (/^\/l\/meetup-join\/[^/]+\/\d+\/?$/.test(url.pathname) ||
        /^\/meet\/\d+\/?$/.test(url.pathname))
    if (!safe || !{ ZOOM: zoom, GOOGLE_MEET: meet, TEAMS: teams }[platform]) {
      ctx.addIssue({
        code: 'custom',
        path: ['meetingLink'],
        message: 'Use a valid join link for the selected meeting platform',
      })
    }
  })

export const quickMeetingRecordingSchema = z
  .object({
    meetingLink: z.string().trim().max(4096).url(),
    requestId: z.string().uuid(),
  })
  .transform((input, ctx) => {
    for (const platform of ['GOOGLE_MEET', 'ZOOM', 'TEAMS'] as const) {
      const result = externalMeetingLinkSchema.safeParse({ ...input, platform })
      if (result.success) return { ...input, platform }
    }
    ctx.addIssue({
      code: 'custom',
      path: ['meetingLink'],
      message: 'Paste a valid Google Meet, Zoom, or Teams join link',
    })
    return z.NEVER
  })
