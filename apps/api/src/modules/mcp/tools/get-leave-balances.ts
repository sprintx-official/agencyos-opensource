import { anniversaryLeaveEnabled } from '../../leaves/leave-rules'
import type { LeaveAllocationDTO, LeavePeriodDTO } from '@agencyos/types'
import { type Prisma } from '@prisma/client'
import { prisma } from '../../../shared/lib/prisma'
import { listAnniversaryAllocations } from '../../leaves/leave-anniversary-allocation'
import { LeaveError } from '../../leaves/leave-error'
import { listAllocations } from '../../leaves/leaves.admin.service'
import { defineHrTool } from '../lib/hr-access'
import { companyToday, personName, utcDate } from '../lib/hr-dates'
import { makeOk, z } from '../mcp.tool-wrapper'

const rosterSelect = { id: true, firstName: true, lastName: true } satisfies Prisma.UserSelect

type RosterUser = Prisma.UserGetPayload<{ select: typeof rosterSelect }>

const inputSchema = z.object({
  year: z.number().int().min(2020).max(2100).optional(),
  userId: z.string().uuid().optional(),
  asOf: z.iso.date().optional(),
})

type Input = z.infer<typeof inputSchema>

interface LeaveBalance {
  type: string
  totalDays: number
  used: number
  remaining: number
  note: string | null
}

type PersonBalance = {
  userId: string
  name: string | null
  balances: LeaveBalance[]
  period?: LeavePeriodDTO
  error?: string
}

type Output = {
  year?: number
  asOf?: string
  people: PersonBalance[]
}

function balanceRows(rows: LeaveAllocationDTO[]): LeaveBalance[] {
  return rows.map(({ type, totalDays, used, remaining, note }) => ({
    type,
    totalDays,
    used,
    remaining,
    note,
  }))
}

async function balancesFor(
  userId: string,
  name: string | null,
  year: number | undefined,
  asOf: string,
): Promise<PersonBalance> {
  if (year !== undefined)
    return { userId, name, balances: balanceRows(await listAllocations(userId, year)) }
  try {
    const { periodStart, nextPeriodStart, allocations } = await listAnniversaryAllocations(
      userId,
      utcDate(asOf),
    )
    return {
      userId,
      name,
      period: { periodStart, nextPeriodStart },
      balances: balanceRows(allocations),
    }
  } catch (err) {
    if (!(err instanceof LeaveError)) throw err
    return { userId, name, balances: [], error: err.message }
  }
}

export const getLeaveBalancesTool = defineHrTool<Input, Output>({
  name: 'get_leave_balances',
  description:
    'Allocated, used and remaining leave for the active period. Pass asOf to select the period containing a date, year to read calendar-year records, or userId to read one employee. OWNER and HR only.',
  inputSchema,
  handler: async (input) => {
    const asOf = input.asOf ?? companyToday()
    const year =
      input.year ?? (anniversaryLeaveEnabled(utcDate(asOf)) ? undefined : Number(asOf.slice(0, 4)))
    const selection = year === undefined ? { asOf } : { year }
    if (input.userId) {
      return makeOk({
        ...selection,
        people: [await balancesFor(input.userId, null, year, asOf)],
      })
    }
    const roster: RosterUser[] = await prisma.user.findMany({
      where: { deletedAt: null, status: 'ACTIVE', role: { notIn: ['OWNER', 'CLIENT'] } },
      select: rosterSelect,
      orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
    })
    const people = await Promise.all(
      roster.map((user) => balancesFor(user.id, personName(user), year, asOf)),
    )
    return makeOk({ ...selection, people })
  },
})
