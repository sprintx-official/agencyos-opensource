import type { Prisma } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import { emptyToNull } from '../../shared/lib/utils'

export async function listContacts(accountId: string) {
  return prisma.accountContact.findMany({
    where: { accountId, deletedAt: null },
    include: { platformHandles: true },
    orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
  })
}

export async function createContact(accountId: string, body: Record<string, unknown>) {
  const cleaned = emptyToNull(body, ['email', 'phone', 'role'])

  return prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    if (cleaned.isPrimary) {
      await tx.accountContact.updateMany({
        where: { accountId, isPrimary: true },
        data: { isPrimary: false },
      })
    }
    return tx.accountContact.create({
      data: { ...cleaned, accountId } as Prisma.AccountContactUncheckedCreateInput,
    })
  })
}

export async function updateContact(
  accountId: string,
  contactId: string,
  body: Record<string, unknown>,
) {
  const { name, email, phone, role, isPrimary, platformIdentifiers } = body
  const data: Record<string, unknown> = {}
  if (name !== undefined) data.name = name
  if (email !== undefined) data.email = email
  if (phone !== undefined) data.phone = phone
  if (role !== undefined) data.role = role
  if (isPrimary !== undefined) data.isPrimary = isPrimary
  if (platformIdentifiers !== undefined) data.platformIdentifiers = platformIdentifiers

  return prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    if (data.isPrimary) {
      await tx.accountContact.updateMany({
        where: { accountId, isPrimary: true, id: { not: contactId } },
        data: { isPrimary: false },
      })
    }
    return tx.accountContact.update({ where: { id: contactId }, data })
  })
}

export async function deleteContact(contactId: string) {
  return prisma.accountContact.delete({ where: { id: contactId } })
}

export async function findContact(contactId: string, accountId: string) {
  return prisma.accountContact.findFirst({ where: { id: contactId, accountId } })
}
