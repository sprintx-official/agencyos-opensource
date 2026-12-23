import { getAttendanceDayTool } from './tools/get-attendance-day'
import { getAttendanceReportTool } from './tools/get-attendance-report'
import { getAttendanceExceptionsTool } from './tools/get-attendance-exceptions'
import { getShiftsAndHolidaysTool } from './tools/get-shifts-and-holidays'
import { getLeaveRequestsTool } from './tools/get-leave-requests'
import { getLeaveRequestTool } from './tools/get-leave-request'
import { getLeaveBalancesTool } from './tools/get-leave-balances'
import { getWhosOutTool } from './tools/get-whos-out'
import { getPeopleOverviewTool } from './tools/get-people-overview'
import { getEmployeesTool } from './tools/get-employees'
import { getEmployeeTool } from './tools/get-employee'
import { getTimesheetTool } from './tools/get-timesheet'
import { getBenchRequestsTool } from './tools/get-bench-requests'

export const hrTools = [
  getAttendanceDayTool,
  getAttendanceReportTool,
  getAttendanceExceptionsTool,
  getShiftsAndHolidaysTool,
  getLeaveRequestsTool,
  getLeaveRequestTool,
  getLeaveBalancesTool,
  getWhosOutTool,
  getPeopleOverviewTool,
  getEmployeesTool,
  getEmployeeTool,
  getTimesheetTool,
  getBenchRequestsTool,
]
