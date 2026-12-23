import { getTeamHours } from '../../hours-sheet/team-hours.service'
import { defineHrTool } from '../lib/hr-access'
import { companyDate, companyToday, isRealDate, mondayOf } from '../lib/hr-dates'
import { makeError, makeOk, z } from '../mcp.tool-wrapper'

const inputSchema = z.object({
  weekStart: companyDate.optional(),
  userId: z.string().uuid().optional(),
})

type Input = z.infer<typeof inputSchema>

export const getTimesheetTool = defineHrTool<Input, Awaited<ReturnType<typeof getTeamHours>>>({
  name: 'get_timesheet',
  description:
    'Weekly hours logged on tasks (from the hours sheet), grouped by role, for builders and BD members: per person, per day, the hours by project and task, including any running timer. weekStart is a YYYY-MM-DD date (default this week, Monday); the week is seven days from it. Pass userId for one person. Hours only, no rates or amounts. OWNER and HR only.',
  inputSchema,
  handler: async (input) => {
    const weekStart = input.weekStart ?? mondayOf(companyToday())
    if (!isRealDate(weekStart)) return makeError('invalid_input', 'weekStart must be a real date')
    const team = await getTeamHours(weekStart)
    if (!input.userId) return makeOk(team)
    const groups = team.groups
      .map((group) => ({
        ...group,
        users: group.users.filter((row) => row.user.id === input.userId),
      }))
      .filter((group) => group.users.length > 0)
    return makeOk({ ...team, groups })
  },
})
