import { defineHrTool } from '../lib/hr-access'
import { listEmployeeSummaries, type EmployeeSummary } from '../lib/hr-employee'
import { makeOk, z } from '../mcp.tool-wrapper'

const inputSchema = z.object({
  query: z.string().trim().min(1).max(100).optional(),
  employmentStatus: z.string().trim().min(1).max(40).optional(),
})

type Input = z.infer<typeof inputSchema>

function matches(employee: EmployeeSummary, query: string): boolean {
  const needle = query.toLowerCase()
  return [
    employee.name,
    employee.email,
    employee.employeeCode,
    employee.department,
    employee.designation,
  ].some((value) => value?.toLowerCase().includes(needle))
}

export const getEmployeesTool = defineHrTool<
  Input,
  { items: EmployeeSummary[]; totalCount: number }
>({
  name: 'get_employees',
  description:
    'Employee HR profiles: name, work email, designation, role, account status, employee code, department, employment type and status, joining date, manager and shift. query matches name, email, code, department or designation; employmentStatus filters exactly. Government IDs, addresses, emergency contacts, phone numbers and pay are never returned. OWNER and HR only.',
  inputSchema,
  handler: async (input) => {
    const items = (await listEmployeeSummaries()).filter(
      (employee) =>
        (!input.query || matches(employee, input.query)) &&
        (!input.employmentStatus || employee.employmentStatus === input.employmentStatus),
    )
    return makeOk({ items, totalCount: items.length })
  },
})
