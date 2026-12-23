import { attendanceHolidays } from '../../attendance/attendance-holidays.service'
import { listAllRequests } from '../../leaves/leaves.admin.service'
import { getPeopleOverview } from '../../people-overview/people-overview.service'
import { defineHrTool } from '../lib/hr-access'
import {
  companyDate,
  companyToday,
  personName,
  rangeError,
  shiftDate,
  utcDate,
} from '../lib/hr-dates'
import { makeError, makeOk, z } from '../mcp.tool-wrapper'

const MAX_DAYS = 62

const inputSchema = z.object({
  from: companyDate.optional(),
  to: companyDate.optional(),
})

type Input = z.infer<typeof inputSchema>

export const getWhosOutTool = defineHrTool<Input, unknown>({
  name: 'get_whos_out',
  description: `Who is out in a date range (default today; at most ${MAX_DAYS} days): approved leave overlapping the range (person, type, kind, dates, total days, unpaid flag), people with approved bench hours by day, and company holidays in the range. Leave reasons are left out; use get_leave_requests for them. OWNER and HR only.`,
  inputSchema,
  handler: async (input) => {
    const from = input.from ?? companyToday()
    const to = input.to ?? from
    const invalid = rangeError(from, to, MAX_DAYS)
    if (invalid) return makeError('invalid_input', invalid)
    const [leaves, overview, holidays] = await Promise.all([
      listAllRequests({ status: 'APPROVED', from, to }),
      getPeopleOverview(from, to),
      attendanceHolidays(utcDate(from), utcDate(shiftDate(to, 1))),
    ])
    return makeOk({
      from,
      to,
      onLeave: leaves.map((leave) => ({
        userId: leave.userId,
        name: leave.userName,
        type: leave.type,
        kind: leave.kind,
        half: leave.half,
        startDate: leave.startDate,
        endDate: leave.endDate,
        totalDays: leave.totalDays,
        isUnpaid: leave.isUnpaid,
      })),
      onBench: overview.rows
        .map((row) => ({
          userId: row.user.id,
          name: personName(row.user),
          days: row.daily
            .filter((day) => day.benchHours > 0)
            .map((day) => ({ date: day.date, benchHours: day.benchHours })),
        }))
        .filter((person) => person.days.length > 0),
      holidays: holidays.map((holiday) => ({
        name: holiday.name,
        date: holiday.date,
        days: holiday.days,
        appliesToEveryone: holiday.userIds.length === 0,
      })),
    })
  },
})
