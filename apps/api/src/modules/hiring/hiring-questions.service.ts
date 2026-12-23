import { Prisma } from '@prisma/client'
import type { QuestionCategory, QuestionDTO, QuestionInterviewType } from '@agencyos/types'
import { prisma } from '../../shared/lib/prisma'
import { ChecklistError } from '../_shared/checklist'
import { questionInclude, toQuestionDTO } from './hiring.dto'

interface CreateQuestionInput {
  questionText: string
  idealAnswer?: string
  category: QuestionCategory
  interviewType: QuestionInterviewType
  tags?: string[]
  isActive?: boolean
}

export async function createQuestion(
  createdById: string,
  input: CreateQuestionInput,
): Promise<QuestionDTO> {
  const created = await prisma.question.create({
    data: {
      questionText: input.questionText,
      idealAnswer: input.idealAnswer ?? null,
      category: input.category,
      interviewType: input.interviewType,
      tags: input.tags ?? [],
      isActive: input.isActive ?? undefined,
      createdById,
    },
    include: questionInclude,
  })
  return toQuestionDTO(created)
}

interface UpdateQuestionInput {
  questionText?: string
  idealAnswer?: string | null
  category?: QuestionCategory
  interviewType?: QuestionInterviewType
  tags?: string[]
  isActive?: boolean
}

export async function updateQuestion(id: string, input: UpdateQuestionInput): Promise<QuestionDTO> {
  const existing = await prisma.question.findUnique({ where: { id }, select: { id: true } })
  if (!existing) throw new ChecklistError('NOT_FOUND', 'Question not found')

  const data: Prisma.QuestionUpdateInput = {}
  if (input.questionText !== undefined) data.questionText = input.questionText
  if (input.idealAnswer !== undefined) data.idealAnswer = input.idealAnswer
  if (input.category !== undefined) data.category = input.category
  if (input.interviewType !== undefined) data.interviewType = input.interviewType
  if (input.tags !== undefined) data.tags = input.tags
  if (input.isActive !== undefined) data.isActive = input.isActive

  const updated = await prisma.question.update({ where: { id }, data, include: questionInclude })
  return toQuestionDTO(updated)
}

export async function deleteQuestion(id: string): Promise<{ id: string }> {
  const existing = await prisma.question.findUnique({ where: { id }, select: { id: true } })
  if (!existing) throw new ChecklistError('NOT_FOUND', 'Question not found')
  await prisma.question.delete({ where: { id } })
  return { id }
}

interface ListQuestionsFilter {
  interviewType?: QuestionInterviewType
  category?: QuestionCategory
  tag?: string
  isActive?: 'true' | 'false'
  q?: string
}

export async function listQuestions(filter: ListQuestionsFilter): Promise<QuestionDTO[]> {
  const where: Prisma.QuestionWhereInput = {}
  if (filter.interviewType) where.interviewType = filter.interviewType
  if (filter.category) where.category = filter.category
  if (filter.tag) where.tags = { has: filter.tag }
  if (filter.isActive !== undefined) where.isActive = filter.isActive === 'true'
  if (filter.q) {
    where.OR = [
      { questionText: { contains: filter.q, mode: 'insensitive' } },
      { tags: { has: filter.q.toLowerCase() } },
    ]
  }

  const rows = await prisma.question.findMany({
    where,
    include: questionInclude,
    orderBy: { createdAt: 'desc' },
  })
  return rows.map(toQuestionDTO)
}
