import { prisma } from '../../shared/lib/prisma'
import { USER_PUBLIC_SELECT } from '../../shared/lib/prisma-selects'

export async function listTags(userId: string, userRole: string) {
  const conditions: { OR: { createdById?: string; id?: { in: string[] } }[] }[] = []
  if (userRole !== 'OWNER') {
    const sharedTagIds = await prisma.docTagShare.findMany({
      where: { userId },
      select: { tagId: true },
    })
    conditions.push({
      OR: [
        { createdById: userId },
        { id: { in: sharedTagIds.map((s: { tagId: string }) => s.tagId) } },
      ],
    })
  }
  return prisma.docTag.findMany({
    where: conditions.length > 0 ? { AND: conditions } : {},
    orderBy: { name: 'asc' },
  })
}

export async function createTag(userId: string, name: string, color?: string | null) {
  return prisma.docTag.create({
    data: { name, color: color || null, createdById: userId },
  })
}

export async function updateTag(tagId: string, data: { name?: string; color?: string | null }) {
  return prisma.docTag.update({ where: { id: tagId }, data })
}

export async function deleteTag(tagId: string) {
  return prisma.docTag.delete({ where: { id: tagId } })
}

export async function shareTag(
  tagId: string,
  users: { userId: string; permission: 'VIEW' | 'EDIT' }[],
) {
  const ops = users.map((u) =>
    prisma.docTagShare.upsert({
      where: { tagId_userId: { tagId, userId: u.userId } },
      update: { permission: u.permission },
      create: { tagId, userId: u.userId, permission: u.permission },
    }),
  )
  await prisma.$transaction(ops)
}

export async function removeTagShare(tagId: string, userId: string) {
  await prisma.docTagShare.delete({
    where: { tagId_userId: { tagId, userId } },
  })
}

export async function assignTag(docId: string, tagId: string) {
  return prisma.docTagAssignment.create({ data: { docId, tagId } })
}

export async function removeTagFromDoc(docId: string, tagId: string) {
  return prisma.docTagAssignment.delete({
    where: { docId_tagId: { docId, tagId } },
  })
}

export async function findTag(tagId: string) {
  return prisma.docTag.findUnique({ where: { id: tagId } })
}

export async function listTagShares(tagId: string) {
  return prisma.docTagShare.findMany({
    where: { tagId },
    include: { user: { select: USER_PUBLIC_SELECT } },
  })
}
