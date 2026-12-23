/* eslint-disable @typescript-eslint/no-explicit-any -- the extended client is deliberately untyped */
import path from 'node:path'
import dotenv from 'dotenv'
dotenv.config({ path: path.resolve(__dirname, '../../../../../.env') })

import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL!,
  max: 20,
})

const basePrisma = new PrismaClient({ adapter })

const SOFT_DELETE_MODELS = [
  'User',
  'Account',
  'AccountContact',
  'Project',
  'Deliverable',
  'Conversation',
  'Message',
  'Attachment',
  'Task',
  'Meeting',
  'CalendarEvent',
  'SalesChannel',
  'ProjectCredential',
  'Opportunity',
  'Asset',
  'Position',
  'JobOpening',
  'Candidate',
  'Question',
  'Interview',
] as const

function isSoftDeleteModel(model: string): boolean {
  return (SOFT_DELETE_MODELS as readonly string[]).includes(model)
}

function injectDeletedAtNull(model: string, args: any) {
  if (isSoftDeleteModel(model)) {
    args.where = { ...args.where, deletedAt: args.where?.deletedAt ?? null }
  }
}

// findFirst (which findUnique is rewritten to) rejects composite-key shorthand like `a_b: {...}`, so spread it
function flattenCompositeUniqueWhere(args: any) {
  const where = args.where
  if (!where || typeof where !== 'object') return
  for (const key of Object.keys(where)) {
    if (!key.includes('_')) continue
    const value = where[key]
    if (!value || typeof value !== 'object' || Array.isArray(value)) continue
    const inner = Object.keys(value)
    if (inner.length > 0 && inner.every((f) => key.split('_').includes(f))) {
      delete where[key]
      Object.assign(where, value)
    }
  }
}

// Soft-delete covers only find*/count/delete*; aggregate, groupBy and raw queries bypass it
const prisma: any = basePrisma.$extends({
  query: {
    $allModels: {
      async delete({ model, args, query }: any) {
        if (isSoftDeleteModel(model)) {
          return (basePrisma as any)[model[0].toLowerCase() + model.slice(1)].update({
            where: args.where,
            data: { deletedAt: new Date() },
          })
        }
        return query(args)
      },
      async deleteMany({ model, args, query }: any) {
        if (isSoftDeleteModel(model)) {
          return (basePrisma as any)[model[0].toLowerCase() + model.slice(1)].updateMany({
            where: args.where,
            data: { deletedAt: new Date() },
          })
        }
        return query(args)
      },
      async findMany({ model, args, query }: any) {
        injectDeletedAtNull(model, args)
        return query(args)
      },
      async findFirst({ model, args, query }: any) {
        injectDeletedAtNull(model, args)
        return query(args)
      },
      async findUnique({ model, args, query }: any) {
        if (isSoftDeleteModel(model)) {
          flattenCompositeUniqueWhere(args)
          injectDeletedAtNull(model, args)
          return (prisma as any)[model[0].toLowerCase() + model.slice(1)].findFirst(args)
        }
        return query(args)
      },
      async count({ model, args, query }: any) {
        injectDeletedAtNull(model, args)
        return query(args)
      },
    },
  },
})

export { prisma, basePrisma as prismaHard }
