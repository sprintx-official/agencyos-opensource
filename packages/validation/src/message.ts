import { PLATFORMS } from '@agencyos/types'
import { z } from 'zod'
import { agentReviewInputSchema } from './agent-review'

const platformEnum = z.enum(PLATFORMS)

const senderTypeEnum = z.enum(['TEAM_MEMBER', 'CLIENT_CONTACT', 'EXTERNAL'])

export const parseImportSchema = z.object({
  platform: platformEnum,
  rawContent: z.string().min(1, 'Paste your chat content'),
  conversationId: z.string().uuid().optional(),
  accountId: z.string().uuid().optional(),
})

export const importJobParamSchema = z.object({
  jobId: z.string().uuid(),
})

export const commitImportSchema = z.object({
  platform: platformEnum,
  accountId: z.string().uuid().optional().or(z.literal('')),
  projectId: z.string().uuid().optional().or(z.literal('')),
  deliverableId: z.string().uuid().optional().or(z.literal('')),
  newAccount: z
    .object({
      name: z.string().min(1),
      country: z.string().optional().or(z.literal('')),
      email: z.string().email().optional().or(z.literal('')),
      contactName: z.string().optional().or(z.literal('')),
    })
    .optional(),
  newProject: z
    .object({
      name: z.string().min(1),
    })
    .optional(),
  salesChannelId: z.string().uuid().optional().or(z.literal('')),
  newGig: z
    .object({
      title: z.string().min(1),
      platform: z.string().optional(),
      url: z.string().optional().or(z.literal('')),
    })
    .optional(),
  rawContent: z.string().min(1),
  accountHandle: z.string().optional().or(z.literal('')),
  proTier: z.string().optional().or(z.literal('')),
  messages: z
    .array(
      z
        .object({
          senderName: z.string(),
          content: z.string(),
          sentAt: z.string().nullable(),
          confidence: z.enum(['HIGH', 'MEDIUM', 'LOW']),
          platform: z.string(),
          messageType: z.enum(['TEXT', 'FILE', 'SYSTEM']).optional(),
          senderType: senderTypeEnum.optional(),
          senderId: z.string().nullable().optional(),
          accountContactId: z.string().nullable().optional(),
          systemCardType: z.enum(['VIDEO_CALL', 'CUSTOM_OFFER', 'ORDER_REQUEST']).optional(),
          systemCardData: z.record(z.string(), z.string().nullable()).optional(),
          agentReview: agentReviewInputSchema.optional(),
          attachmentRefs: z.array(z.string()).optional(),
          replyQuote: z
            .object({
              quotedSender: z.string(),
              quotedText: z.string(),
            })
            .optional(),
          gig: z
            .object({
              title: z.string(),
              isPromoted: z.boolean().optional(),
            })
            .nullable()
            .optional(),
        })
        .refine(
          (message) =>
            !message.agentReview?.redactions.some(
              (range) => range.end > Array.from(message.content).length,
            ),
          'Redaction is outside the message text',
        ),
    )
    .min(1, 'At least one message required'),
  participantMappings: z.record(
    z.string(),
    z.object({
      type: senderTypeEnum,
      id: z.string().nullable(),
    }),
  ),
  detectedMeetings: z
    .array(
      z.object({
        senderName: z.string(),
        sentAt: z.string().nullable(),
        duration: z.string().nullable(),
        hasRecording: z.boolean(),
        rawContent: z.string(),
      }),
    )
    .optional(),
  credentials: z
    .array(
      z.object({
        label: z.string(),
        type: z.enum(['API_KEY', 'LOGIN', 'URL', 'DATABASE', 'SSH_KEY', 'ENV_VAR', 'OTHER']),
        value: z.record(z.string(), z.string().nullable()),
        source: z.string().optional(),
        sourceMessageIndex: z.number().nullable().optional(),
        action: z.enum(['CREATE', 'UPDATE']),
        existingLabel: z.string().nullable().optional(),
      }),
    )
    .optional(),
})

export const updateImportedMessageSchema = z.object({
  content: z.string().optional(),
  senderType: z.enum(['TEAM_MEMBER', 'CLIENT_CONTACT']).optional(),
  externalSenderName: z.string().optional(),
  senderId: z.string().uuid().optional(),
  accountContactId: z.string().uuid().optional(),
  sentAt: z.string().optional(),
  messageType: z.string().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
})

export const addImportedMessageSchema = z.object({
  content: z.string().optional(),
  messageType: z.enum(['TEXT', 'FILE', 'SYSTEM']).optional(),
  senderType: senderTypeEnum.optional(),
  senderId: z.string().uuid().optional(),
  accountContactId: z.string().uuid().optional(),
  externalSenderName: z.string().optional(),
  sentAt: z.string().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
})
