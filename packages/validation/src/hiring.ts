import {
  CANDIDATE_STATUSES,
  EDUCATION_DEGREES,
  JOB_OPENING_STATUSES,
  POSITION_SORTS,
  POSITION_STATUSES,
  QUESTION_CATEGORIES,
  QUESTION_INTERVIEW_TYPES,
} from '@agencyos/types'
import { z } from 'zod'

const isoDateRe = /^\d{4}-\d{2}-\d{2}$/

// Loom share/embed links only — matches the viewer parser in candidate-detail-utils.
export const loomUrlRe = /^https?:\/\/(www\.)?loom\.com\/(share|embed)\/[\w-]+/i

export const candidateStatusSchema = z.enum(CANDIDATE_STATUSES)
export const educationLevelSchema = z.enum(EDUCATION_DEGREES)
export const jobOpeningStatusSchema = z.enum(JOB_OPENING_STATUSES)
export const positionStatusSchema = z.enum(POSITION_STATUSES)
export const positionSortSchema = z.enum(POSITION_SORTS)
export const questionCategorySchema = z.enum(QUESTION_CATEGORIES)
export const questionInterviewTypeSchema = z.enum(QUESTION_INTERVIEW_TYPES)

export const createPositionSchema = z
  .object({
    title: z.string().trim().min(1).max(160),
    description: z.string().max(2000).nullable().optional(),
    department: z.string().trim().max(160).nullable().optional(),
    location: z.string().trim().max(160).nullable().optional(),
    status: positionStatusSchema.optional(),
  })
  .strict()

export const updatePositionSchema = createPositionSchema
  .partial()
  .refine((d) => Object.keys(d).length > 0, { message: 'No fields to update' })

export const listPositionsQuerySchema = z
  .object({
    status: positionStatusSchema.optional(),
    sort: positionSortSchema.optional(),
    q: z.string().trim().max(160).optional(),
  })
  .strict()

export const createJobOpeningSchema = z
  .object({
    positionId: z.string().uuid(),
    jobCode: z
      .string()
      .trim()
      .toUpperCase()
      .max(40)
      .regex(/^[A-Z0-9-]+$/, 'Uppercase letters, numbers, and hyphens only')
      .optional(),
    quantity: z.coerce.number().int().min(1).optional(),
    deadline: z.string().regex(isoDateRe).nullable().optional(),
    description: z.string().max(5000).nullable().optional(),
    requirements: z.string().max(5000).nullable().optional(),
    salaryRange: z.string().trim().max(160).nullable().optional(),
    status: jobOpeningStatusSchema.optional(),
  })
  .strict()

export const updateJobOpeningSchema = createJobOpeningSchema
  .omit({ jobCode: true })
  .partial()
  .refine((d) => Object.keys(d).length > 0, { message: 'No fields to update' })

export const listJobOpeningsQuerySchema = z
  .object({
    status: jobOpeningStatusSchema.optional(),
    positionId: z.string().uuid().optional(),
    q: z.string().trim().max(160).optional(),
  })
  .strict()

const candidateBase = {
  name: z.string().trim().min(1).max(160),
  email: z.string().trim().email().max(200).nullable().optional(),
  phone: z.string().trim().max(40).nullable().optional(),
  city: z.string().trim().max(120).nullable().optional(),
  institute: z.string().trim().max(200).nullable().optional(),
  educationLevel: educationLevelSchema.nullable().optional(),
  graduationYear: z.coerce.number().int().min(1950).max(2100).nullable().optional(),
  currentPosition: z.string().trim().max(160).nullable().optional(),
  currentCompany: z.string().trim().max(160).nullable().optional(),
  experienceYears: z.coerce.number().int().min(0).max(80).nullable().optional(),
  noticePeriod: z.string().trim().max(120).nullable().optional(),
  reasonToSwitch: z.string().max(2000).nullable().optional(),
  currentSalary: z.coerce.number().int().min(0).nullable().optional(),
  expectedSalary: z.coerce.number().int().min(0).nullable().optional(),
  expectedSalaryPartTime: z.coerce.number().int().min(0).nullable().optional(),
  appliedJobOpeningId: z.string().uuid().nullable().optional(),
  loomLink: z
    .string()
    .trim()
    .url()
    .max(500)
    .refine((v) => loomUrlRe.test(v), 'Enter a valid Loom link (loom.com/share/…)')
    .nullable()
    .optional(),
  hrRemarks: z.string().max(4000).nullable().optional(),
  interviewerRemarks: z.string().max(4000).nullable().optional(),
  status: candidateStatusSchema.optional(),
}

export const createCandidateSchema = z.object(candidateBase).strict()

export const updateCandidateSchema = createCandidateSchema
  .partial()
  .refine((d) => Object.keys(d).length > 0, { message: 'No fields to update' })

export const candidateStatusUpdateSchema = z
  .object({
    status: candidateStatusSchema,
  })
  .strict()

export const listCandidatesQuerySchema = z
  .object({
    status: candidateStatusSchema.optional(),
    jobOpeningId: z.string().uuid().optional(),
    q: z.string().trim().max(160).optional(),
  })
  .strict()

export const careersEmailAttachmentRequestSchema = z
  .object({
    messageId: z.string().trim().min(1).max(2048),
    attachmentId: z.string().trim().min(1).max(2048),
  })
  .strict()

export const importCareersEmailCandidateSchema = careersEmailAttachmentRequestSchema
  .extend({
    name: z.string().trim().min(1).max(160),
  })
  .strict()

export const candidateResumeFillSchema = z
  .object({
    name: z.string().trim().min(1).max(160).nullable(),
    email: z.string().trim().email().max(200).nullable(),
    phone: z.string().trim().max(40).nullable(),
    city: z.string().trim().max(120).nullable(),
    institute: z.string().trim().max(200).nullable(),
    educationLevel: educationLevelSchema.nullable(),
    graduationYear: z.number().int().min(1950).max(2100).nullable(),
    currentPosition: z.string().trim().max(160).nullable(),
    currentCompany: z.string().trim().max(160).nullable(),
    experienceYears: z.number().int().min(0).max(80).nullable(),
  })
  .strict()

function uniqueMessageIds(values: Array<{ messageId: string }>, ctx: z.RefinementCtx): void {
  const seen = new Set<string>()
  values.forEach((value, index) => {
    if (seen.has(value.messageId)) {
      ctx.addIssue({
        code: 'custom',
        message: 'Duplicate message ID',
        path: [index, 'messageId'],
      })
    }
    seen.add(value.messageId)
  })
}

export const bulkImportCareersEmailCandidatesSchema = z
  .object({
    items: z.array(importCareersEmailCandidateSchema).min(1).max(50).superRefine(uniqueMessageIds),
  })
  .strict()

export const bulkDismissCareersEmailCandidatesSchema = z
  .object({
    messageIds: z
      .array(z.string().trim().min(1).max(2048))
      .min(1)
      .max(50)
      .superRefine((messageIds, ctx) =>
        uniqueMessageIds(
          messageIds.map((messageId) => ({ messageId })),
          ctx,
        ),
      ),
  })
  .strict()

export const createQuestionSchema = z
  .object({
    questionText: z.string().trim().min(10).max(1000),
    idealAnswer: z.string().max(2000).nullable().optional(),
    category: questionCategorySchema,
    interviewType: questionInterviewTypeSchema,
    tags: z.array(z.string().trim().toLowerCase().max(40)).max(20).optional(),
    isActive: z.boolean().optional(),
  })
  .strict()

export const updateQuestionSchema = createQuestionSchema
  .partial()
  .refine((d) => Object.keys(d).length > 0, { message: 'No fields to update' })

export const listQuestionsQuerySchema = z
  .object({
    interviewType: questionInterviewTypeSchema.optional(),
    category: questionCategorySchema.optional(),
    tag: z.string().trim().toLowerCase().max(40).optional(),
    isActive: z.union([z.literal('true'), z.literal('false')]).optional(),
    q: z.string().trim().max(160).optional(),
  })
  .strict()

const timeRe = /^([01]\d|2[0-3]):[0-5]\d$/

export const interviewStatusSchema = z.enum(['SCHEDULED', 'COMPLETED', 'CANCELLED', 'RESCHEDULED'])

export const createInterviewSchema = z
  .object({
    candidateId: z.string().uuid(),
    interviewerId: z.string().uuid(),
    type: questionInterviewTypeSchema,
    scheduledDate: z.string().regex(isoDateRe),
    scheduledTime: z.string().regex(timeRe),
    durationMinutes: z.coerce.number().int().min(15).max(240).optional(),
    location: z.string().trim().max(200).nullable().optional(),
    meetingLink: z.string().trim().max(500).nullable().optional(),
    notes: z.string().trim().max(1000).nullable().optional(),
  })
  .strict()

export const rescheduleInterviewSchema = z
  .object({
    scheduledDate: z.string().regex(isoDateRe),
    scheduledTime: z.string().regex(timeRe),
    durationMinutes: z.coerce.number().int().min(15).max(240).optional(),
    reason: z.string().trim().max(1000).nullable().optional(),
  })
  .strict()

export const updateInterviewSchema = z
  .object({
    type: questionInterviewTypeSchema.optional(),
    interviewerId: z.string().uuid().optional(),
    scheduledDate: z.string().regex(isoDateRe).optional(),
    scheduledTime: z.string().regex(timeRe).optional(),
    durationMinutes: z.coerce.number().int().min(15).max(240).optional(),
    location: z.string().trim().max(200).nullable().optional(),
    meetingLink: z.string().trim().max(500).nullable().optional(),
    notes: z.string().trim().max(1000).nullable().optional(),
    feedback: z.string().trim().max(2000).nullable().optional(),
    rating: z.coerce.number().int().min(1).max(5).nullable().optional(),
    status: interviewStatusSchema.optional(),
  })
  .strict()
  .refine((d) => Object.keys(d).length > 0, { message: 'No fields to update' })

export const cancelInterviewSchema = z
  .object({
    reason: z.string().trim().max(1000).nullable().optional(),
  })
  .strict()

export const assignInterviewersSchema = z
  .object({
    callInterview: z.array(z.string().uuid()).optional(),
    technicalInterview: z.array(z.string().uuid()).optional(),
    finalInterview: z.array(z.string().uuid()).optional(),
  })
  .strict()
  .refine((d) => Object.keys(d).length > 0, { message: 'No stages provided' })

export const listInterviewsQuerySchema = z
  .object({
    candidateId: z.string().uuid().optional(),
    status: interviewStatusSchema.optional(),
    type: questionInterviewTypeSchema.optional(),
    q: z.string().trim().max(160).optional(),
  })
  .strict()

export const interviewerRemarksSchema = z
  .object({
    interviewerRemarks: z.string().max(4000).nullable().optional(),
  })
  .strict()

export const generateQuestionsQuerySchema = z
  .object({
    count: z.coerce.number().int().min(1).max(50).optional(),
    category: z.enum(['All', 'TECHNICAL', 'BEHAVIORAL', 'GENERAL', 'PROBLEM_SOLVING']).optional(),
  })
  .strict()

export const responseRatingSchema = z.enum(['CORRECT', 'PARTIAL_CORRECT', 'WRONG'])

export const updateResponseSchema = z
  .object({
    answer: z.string().trim().max(2000).nullable().optional(),
    rating: responseRatingSchema.optional(),
    interviewerNotes: z.string().trim().max(1000).nullable().optional(),
  })
  .strict()
  .refine((d) => Object.keys(d).length > 0, { message: 'No fields to update' })

export const hiringIdParamSchema = z.object({
  id: z.string().uuid(),
})

export const hiringResumeFillJobParamSchema = z
  .object({
    id: z.string().uuid(),
    jobId: z.string().uuid(),
  })
  .strict()

export const candidateResumeFillRequestSchema = z.object({ requestId: z.string().uuid() }).strict()
