import { getPeopleOverview } from '../../people-overview/people-overview.service'
import { defineHrTool } from '../lib/hr-access'
import { companyDate, companyToday, rangeError, shiftDate } from '../lib/hr-dates'
import { makeError, makeOk, z } from '../mcp.tool-wrapper'

const MAX_DAYS = 62

const inputSchema = z.object({
  from: companyDate.optional(),
  to: companyDate.optional(),
  userId: z.string().uuid().optional(),
  includeDays: z.boolean().default(false),
})

type Input = z.infer<typeof inputSchema>

export const getPeopleOverviewTool = defineHrTool<Input, unknown>({
  name: 'get_people_overview',
  description: `Per-person hours for a date range (default the last 7 days; at most ${MAX_DAYS} days): hours tracked on tasks, hours worked from attendance, approved bench and leave hours, days present, late days and missed checkouts. includeDays adds a day-by-day breakdown. Pass userId for one person. OWNER and HR only.`,
  inputSchema,
  handler: async (input) => {
    const to = input.to ?? companyToday()
    const from = input.from ?? shiftDate(to, -6)
    const invalid = rangeError(from, to, MAX_DAYS)
    if (invalid) return makeError('invalid_input', invalid)
    const overview = await getPeopleOverview(from, to, input.userId ? [input.userId] : undefined)
    if (input.includeDays) return makeOk(overview)
    return makeOk({ ...overview, rows: overview.rows.map(({ daily: _daily, ...row }) => row) })
  },
})
