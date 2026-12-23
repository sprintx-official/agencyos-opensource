import { MCP_HR_WORKSPACE_ROLES, hasRole } from '@agencyos/types'
import { makeError, makeOk } from '../mcp.errors'
import { hasFullOwnerReadAccess } from './owner-read-access'
import { defineTool, type ToolContext, type ToolDefinition } from '../mcp.tool-wrapper'

export const HR_TOOL_NAMES: ReadonlySet<string> = new Set([
  'get_attendance_day',
  'get_attendance_report',
  'get_attendance_exceptions',
  'get_shifts_and_holidays',
  'get_leave_requests',
  'get_leave_request',
  'get_leave_balances',
  'get_whos_out',
  'get_people_overview',
  'get_employees',
  'get_employee',
  'get_timesheet',
  'get_bench_requests',
])

const HR_SENSITIVE_KEYS: ReadonlySet<string> = new Set([
  'cnic',
  'ntn',
  'address',
  'emergencyContactName',
  'emergencyContactPhone',
  'phone',
  'avatarUrl',
  'assigneeAvatarUrl',
  'userIds',
])

export function isHrWorkspace(ctx: Pick<ToolContext, 'role'>): boolean {
  return hasRole(ctx.role, MCP_HR_WORKSPACE_ROLES)
}

export function canUseHrTools(ctx: Pick<ToolContext, 'role' | 'scopes'>): boolean {
  return isHrWorkspace(ctx) || hasFullOwnerReadAccess(ctx)
}

function stripHrSensitive<T>(value: T): T {
  if (Array.isArray(value)) return value.map((item) => stripHrSensitive(item)) as T
  if (!value || typeof value !== 'object') return value
  const proto = Object.getPrototypeOf(value)
  if (proto !== Object.prototype && proto !== null) return value
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>)
      .filter(([key]) => !HR_SENSITIVE_KEYS.has(key))
      .map(([key, item]) => [key, stripHrSensitive(item)]),
  ) as T
}

export function defineHrTool<Input, Output>(def: ToolDefinition<Input, Output>) {
  return defineTool<Input, Output>({
    ...def,
    handler: async (input, ctx) => {
      if (!canUseHrTools(ctx)) {
        return makeError('access_denied', 'Only HR and owners can use HR tools')
      }
      const result = await def.handler(input, ctx)
      return result.ok ? makeOk(stripHrSensitive(result.data)) : result
    },
  })
}
