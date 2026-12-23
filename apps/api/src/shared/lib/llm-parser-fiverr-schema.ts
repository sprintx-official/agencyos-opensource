import { z } from 'zod'

const FiverrReplyTo = z.object({
  sender: z.string(),
  text: z.string(),
})
const FiverrGig = z.object({
  title: z.string(),
  isPromoted: z.boolean(),
})
const FiverrBrief = z.object({
  title: z.string(),
  description: z.string(),
  budget: z.number().nullable(),
  budgetType: z.enum(['FIXED', 'HOURLY']).nullable(),
  budgetRaw: z.string(),
  deliveryDays: z.number().nullable(),
  deliveryRaw: z.string(),
  companyWebsite: z.string().nullable(),
  industry: z.string().nullable(),
  techStack: z.array(z.string()),
  responseCount: z.number().nullable(),
})
const FiverrMeeting = z.object({
  duration: z.string().nullable(),
  hasRecording: z.boolean(),
})
const FiverrOffer = z.object({
  price: z.number().nullable(),
  delivery: z.string().nullable(),
  description: z.string().nullable(),
})
const FiverrCredential = z.object({
  label: z.string(),
  type: z.enum(['LOGIN', 'API_KEY', 'SSH_KEY', 'DATABASE', 'OTHER']),
  value: z.string(),
})
const FiverrMessage = z.object({
  commercialQuotes: z.array(z.string()).optional(),
  senderName: z.string(),
  sentAt: z.string().nullable(),
  type: z.enum([
    'TEXT',
    'BRIEF',
    'BRIEF_RESPONSE',
    'VIDEO_CALL',
    'CUSTOM_OFFER',
    'ORDER_REQUEST',
    'INTERNAL',
  ]),
  senderRole: z.enum(['CLIENT', 'TEAM', 'SYSTEM']),
  content: z.string().nullable(),
  gig: FiverrGig.nullable(),
  brief: FiverrBrief.nullable(),
  meeting: FiverrMeeting.nullable(),
  offer: FiverrOffer.nullable(),
  credentials: z.array(FiverrCredential).nullable(),
  attachments: z.array(z.string()).nullable(),
  replyTo: FiverrReplyTo.nullable(),
})
export const FiverrChatResult = z.object({
  messages: z.array(FiverrMessage),
  accountHandle: z.string().nullable(),
  proTier: z.string().nullable(),
})
export type FiverrChatResultType = z.infer<typeof FiverrChatResult>
