import { prisma } from '../../shared/lib/prisma'

export async function getProjectTrackedHours(projectId: string) {
  const tracked = await prisma.timeEntry.aggregate({
    _sum: { hours: true },
    where: {
      OR: [
        { projectId },
        { deliverable: { projectId } },
        { task: { projectId } },
        { task: { deliverable: { projectId } } },
      ],
    },
  })

  return Number(tracked._sum.hours ?? 0)
}
