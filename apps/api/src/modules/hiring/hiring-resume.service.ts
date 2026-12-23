import { GetObjectCommand } from '@aws-sdk/client-s3'
import { prisma } from '../../shared/lib/prisma'
import { R2_BUCKET, s3 } from '../../shared/lib/storage'
import { ChecklistError } from '../_shared/checklist'
import { isManager, type Viewer } from './hiring-interviews.service'

interface CandidateResume {
  bytes: Uint8Array
  mimeType: string
  fileName: string
}

export async function getCandidateResume(
  candidateId: string,
  viewer: Viewer,
): Promise<CandidateResume> {
  const row = await prisma.candidate.findFirst({
    where: isManager(viewer.role)
      ? { id: candidateId }
      : {
          id: candidateId,
          stageInterviewers: { some: { userId: viewer.userId } },
        },
    select: { resumeStorageKey: true, resumeFileName: true },
  })
  if (!row?.resumeStorageKey) {
    throw new ChecklistError('NOT_FOUND', 'Resume not found')
  }

  const object = await s3.send(
    new GetObjectCommand({
      Bucket: R2_BUCKET,
      Key: row.resumeStorageKey,
    }),
  )
  if (!object.Body) {
    throw new ChecklistError('NOT_FOUND', 'Resume not found')
  }

  const fileName = row.resumeFileName ?? row.resumeStorageKey.split('/').at(-1) ?? 'Resume'
  return {
    bytes: await object.Body.transformToByteArray(),
    mimeType: object.ContentType ?? resumeMimeType(fileName),
    fileName,
  }
}

function resumeMimeType(fileName: string): string {
  const name = fileName.toLowerCase()
  if (name.endsWith('.pdf')) return 'application/pdf'
  if (name.endsWith('.docx')) {
    return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  }
  if (name.endsWith('.doc')) return 'application/msword'
  return 'application/octet-stream'
}
