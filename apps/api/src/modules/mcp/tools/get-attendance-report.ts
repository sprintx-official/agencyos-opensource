import { getTeamMonthly, getTeamWeekly } from '../../attendance/attendance.team.service'
import { getYearlyAttendance } from '../../attendance/attendance-yearly.service'
import { defineHrTool } from '../lib/hr-access'
import { companyDate, isRealDate } from '../lib/hr-dates'
import { makeError, makeOk, z } from '../mcp.tool-wrapper'

const inputSchema = z.object({
  weekStart: companyDate.optional(),
  month: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Use YYYY-MM')
    .optional(),
  year: z.number().int().min(2000).max(2100).optional(),
  userId: z.string().uuid().optional(),
  includeDays: z.boolean().default(false),
})

type Input = z.infer<typeof inputSchema>

async function monthReport(month: string, userIds: string[] | undefined, includeDays: boolean) {
  const report = await getTeamMonthly(month, userIds)
  return {
    period: 'month' as const,
    month: report.month,
    users: report.users.map(({ heatmap, ...user }) =>
      includeDays ? { ...user, days: heatmap.map(({ record: _record, ...day }) => day) } : user,
    ),
  }
}

async function yearReport(userId: string, year: number, includeDays: boolean) {
  const report = await getYearlyAttendance(userId, year)
  if (!report) return null
  return {
    period: 'year' as const,
    ...report,
    months: report.months.map(({ days, ...month }) =>
      includeDays ? { ...month, days: days.map(({ record: _record, ...day }) => day) } : month,
    ),
  }
}

export const getAttendanceReportTool = defineHrTool<Input, unknown>({
  name: 'get_attendance_report',
  description:
    'Per-person attendance totals for one period. Pass exactly one of: weekStart (YYYY-MM-DD, seven days from that date, with each day), month (YYYY-MM: days present, workdays, worked/office/remote/break time, on-time, late and total late minutes, absences, missed checkouts, holidays and leave counts by type), or year (calendar year for one person, requires userId). Pass userId to limit week or month to one person. includeDays adds the day-by-day states for month and year. OWNER and HR only.',
  inputSchema,
  handler: async (input) => {
    const periods = [input.weekStart, input.month, input.year].filter((v) => v !== undefined)
    if (periods.length !== 1) {
      return makeError('invalid_input', 'Pass exactly one of weekStart, month or year')
    }
    const userIds = input.userId ? [input.userId] : undefined
    if (input.weekStart) {
      if (!isRealDate(input.weekStart)) {
        return makeError('invalid_input', 'weekStart must be a real date')
      }
      return makeOk({ period: 'week', ...(await getTeamWeekly(input.weekStart, userIds)) })
    }
    if (input.month) return makeOk(await monthReport(input.month, userIds, input.includeDays))
    if (!input.userId) return makeError('invalid_input', 'A yearly report needs userId')
    const report = await yearReport(input.userId, input.year as number, input.includeDays)
    return report ? makeOk(report) : makeError('not_found', 'Employee not found')
  },
})
