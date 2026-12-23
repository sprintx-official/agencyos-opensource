import { getTeamDaily } from '../../attendance/attendance.team.service'
import { defineHrTool } from '../lib/hr-access'
import { companyDate, companyToday, isRealDate } from '../lib/hr-dates'
import { makeError, makeOk, z } from '../mcp.tool-wrapper'

const inputSchema = z.object({
  date: companyDate.optional(),
  userId: z.string().uuid().optional(),
})

type Input = z.infer<typeof inputSchema>

export const getAttendanceDayTool = defineHrTool<Input, Awaited<ReturnType<typeof getTeamDaily>>>({
  name: 'get_attendance_day',
  description:
    'Attendance for one company date (YYYY-MM-DD, default today): a summary (strength, present, not present, late, on leave, remote, holidays) and one row per tracked team member with presence (PRESENT, ON_LEAVE, ON_HOLIDAY, UPCOMING_SHIFT, OVERDUE, UNSCHEDULED), check-in and check-out, office and remote segments, breaks, lateness and leave. Pass userId for one person. OWNER and HR only.',
  inputSchema,
  handler: async (input) => {
    const date = input.date ?? companyToday()
    if (!isRealDate(date)) return makeError('invalid_input', 'date must be a real date')
    return makeOk(await getTeamDaily(date, input.userId ? [input.userId] : undefined))
  },
})
