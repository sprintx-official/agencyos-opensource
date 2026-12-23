import type { Prisma } from '@prisma/client'
import { hasFullOwnerReadAccess, type ReadAccessContext } from './owner-read-access'

const noImportedAttachments: Prisma.AttachmentWhereInput = {
  NOT: { message: { conversation: { type: 'IMPORTED' } } },
}

export function importedAttachmentFilter(ctx: ReadAccessContext): Prisma.AttachmentWhereInput {
  return hasFullOwnerReadAccess(ctx) ? {} : noImportedAttachments
}
