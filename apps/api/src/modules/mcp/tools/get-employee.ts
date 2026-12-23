import { defineHrTool } from '../lib/hr-access'
import { listEmployeeSummaries, type EmployeeSummary } from '../lib/hr-employee'
import { makeError, makeOk, z } from '../mcp.tool-wrapper'

const inputSchema = z.object({
  userId: z.string().uuid(),
})

type Input = z.infer<typeof inputSchema>

export const getEmployeeTool = defineHrTool<Input, EmployeeSummary>({
  name: 'get_employee',
  description:
    "One person's HR profile by userId: name, work email, designation, role, account status, employee code, department, employment type and status, joining date, manager and shift. Government IDs, addresses, emergency contacts, phone numbers and pay are never returned. OWNER and HR only.",
  inputSchema,
  handler: async (input) => {
    const employee = (await listEmployeeSummaries()).find((item) => item.userId === input.userId)
    return employee ? makeOk(employee) : makeError('not_found', 'Employee not found')
  },
})
