import { listAllShiftsWithCounts } from '../../attendance/shift.service'
import { attendanceHolidays } from '../../attendance/attendance-holidays.service'
import { defineHrTool } from '../lib/hr-access'
import { companyToday } from '../lib/hr-dates'
import { makeOk, z } from '../mcp.tool-wrapper'
import { currentPolicy } from '../../../shared/lib/policy'

const inputSchema = z.object({
  year: z.number().int().min(2000).max(2100).optional(),
})

type Input = z.infer<typeof inputSchema>

export const getShiftsAndHolidaysTool = defineHrTool<Input, unknown>({
  name: 'get_shifts_and_holidays',
  description:
    'All shifts (name, start and end time, grace minutes, working ISO weekdays 1=Mon..7=Sun, active flag, how many people are assigned) and the company holidays for a calendar year (default this year): name, date, day allowance (1 or 0.5) and whether it applies to everyone or only some people. OWNER and HR only.',
  inputSchema,
  handler: async (input) => {
    const year = input.year ?? Number(companyToday().slice(0, 4))
    const [shifts, holidays] = await Promise.all([
      listAllShiftsWithCounts(),
      attendanceHolidays(new Date(Date.UTC(year, 0, 1)), new Date(Date.UTC(year + 1, 0, 1))),
    ])
    return makeOk({
      year,
      timezone: currentPolicy().timezone,
      shifts: shifts.map((shift: (typeof shifts)[number]) => ({
        ...shift,
        graceMinutes: shift.graceMinutes ?? currentPolicy().defaultGraceMinutes,
      })),
      holidays: holidays.map((holiday) => ({
        name: holiday.name,
        date: holiday.date,
        days: holiday.days,
        appliesToEveryone: holiday.userIds.length === 0,
        appliesToCount: holiday.userIds.length,
      })),
    })
  },
})
