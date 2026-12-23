import { prisma } from '../../shared/lib/prisma'

const TAG_PALETTE = ['amber', 'green', 'purple', 'blue', 'red', 'teal', 'orange', 'rose', 'indigo']

export async function listTags() {
  return prisma.tag.findMany({ orderBy: { name: 'asc' } })
}

export async function createTag(name: string, color?: string) {
  const trimmed = name.trim()
  const existing = await prisma.tag.findUnique({ where: { name: trimmed } })
  if (existing) return existing
  const chosen = color || TAG_PALETTE[Math.floor(Math.random() * TAG_PALETTE.length)]
  return prisma.tag.create({ data: { name: trimmed, color: chosen } })
}
