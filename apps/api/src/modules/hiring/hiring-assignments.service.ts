import type { Prisma } from '@prisma/client'
import type { QuestionInterviewType, StageAssignmentDTO } from '@agencyos/types'
import { prisma } from '../../shared/lib/prisma'
import { ChecklistError } from '../_shared/checklist'
import { stageAssignmentSelect, toStageAssignmentDTO } from './hiring.dto'
import { isAssignedToCandidate, isManager, type Viewer } from './hiring-interviews.service'

const STAGE_FROM_KEY: Record<string, QuestionInterviewType> = {
  callInterview: 'CALL_INTERVIEW',
  technicalInterview: 'TECHNICAL_INTERVIEW',
  finalInterview: 'FINAL_INTERVIEW',
}

export async function getCandidateAssignments(
  candidateId: string,
  viewer: Viewer,
): Promise<StageAssignmentDTO> {
  if (!isManager(viewer.role) && !(await isAssignedToCandidate(viewer.userId, candidateId))) {
    throw new ChecklistError('NOT_FOUND', 'Candidate not found')
  }
  const rows = await prisma.candidateStageInterviewer.findMany({
    where: { candidateId },
    select: stageAssignmentSelect,
  })
  return toStageAssignmentDTO(rows)
}

interface AssignInterviewersInput {
  callInterview?: string[]
  technicalInterview?: string[]
  finalInterview?: string[]
}

export async function assignInterviewers(
  candidateId: string,
  viewer: Viewer,
  input: AssignInterviewersInput,
): Promise<StageAssignmentDTO> {
  const candidate = await prisma.candidate.findUnique({
    where: { id: candidateId },
    select: { id: true },
  })
  if (!candidate) throw new ChecklistError('NOT_FOUND', 'Candidate not found')

  await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    for (const [key, stage] of Object.entries(STAGE_FROM_KEY)) {
      const userIds = input[key as keyof AssignInterviewersInput]
      if (userIds === undefined) continue
      await tx.candidateStageInterviewer.deleteMany({ where: { candidateId, stage } })
      if (userIds.length > 0) {
        await tx.candidateStageInterviewer.createMany({
          data: userIds.map((userId) => ({ candidateId, userId, stage })),
          skipDuplicates: true,
        })
      }
      // unassigned interviewers lose their interviews for this stage (notIn [] clears all)
      await tx.interview.updateMany({
        where: { candidateId, type: stage, interviewerId: { notIn: userIds }, deletedAt: null },
        data: { deletedAt: new Date() },
      })
    }
  })

  return getCandidateAssignments(candidateId, viewer)
}
