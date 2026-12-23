import { getPeopleOverview } from '../../people-overview/people-overview.service'
import { defineHrTool } from '../lib/hr-access'
import { companyDate, companyToday, personName, rangeError, shiftDate } from '../lib/hr-dates'
import { makeError, makeOk, z } from '../mcp.tool-wrapper'

const MAX_DAYS = 62
const EXCEPTION_STATUSES = new Set(['MISSED_CHECKOUT', 'NO_SHOW'])

const inputSchema = z.object({
  from: companyDate.optional(),
  to: companyDate.optional(),
  userId: z.string().uuid().optional(),
})

type Input = z.infer<typeof inputSchema>

interface AttendanceException {
  date: string
  status: string
  user: { id: string; name: string }
  workedHours: number
}

type Output = { from: string; to: string; items: AttendanceException[]; totalCount: number }

export const getAttendanceExceptionsTool = defineHrTool<Input, Output>({
  name: 'get_attendance_exceptions',
  description: `Attendance records that need an HR fix in a date range: missed checkouts (MISSED_CHECKOUT) and no-shows (NO_SHOW), one item per person per day, oldest first. Defaults to the last 7 days up to today; at most ${MAX_DAYS} days. Pass userId for one person. OWNER and HR only.`,
  inputSchema,
  handler: async (input) => {
    const to = input.to ?? companyToday()
    const from = input.from ?? shiftDate(to, -6)
    const invalid = rangeError(from, to, MAX_DAYS)
    if (invalid) return makeError('invalid_input', invalid)
    const overview = await getPeopleOverview(from, to, input.userId ? [input.userId] : undefined)
    const items = overview.rows
      .flatMap((row) =>
        row.daily
          .filter((day) => day.attendanceStatus && EXCEPTION_STATUSES.has(day.attendanceStatus))
          .map((day) => ({
            date: day.date,
            status: day.attendanceStatus as string,
            user: { id: row.user.id, name: personName(row.user) },
            workedHours: day.workedHours,
          })),
      )
      .sort((a, b) => a.date.localeCompare(b.date) || a.user.name.localeCompare(b.user.name))
    return makeOk({ from, to, items, totalCount: items.length })
  },
})
