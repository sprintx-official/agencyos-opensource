import { Router, type Response } from 'express'
import { createEmployeeRecordSchema, updateEmployeeRecordSchema } from '@agencyos/validation'
import { HttpError } from '../../shared/lib/http-error'
import { logger } from '../../shared/lib/logger'
import { authenticate, type AuthRequest } from '../../shared/middleware/auth'
import { clientGate } from '../../shared/middleware/client-gate'
import { requireRole } from '../../shared/middleware/roles'
import { validate } from '../../shared/middleware/validate'
import { mayChangeEmail, OWNER_ONLY_LOGIN_MESSAGE } from '../../shared/access/account-takeover'
import {
  createEmployeeRecord,
  deleteEmployeeRecord,
  EmployeeServiceError,
  listEmployeeRecords,
  updateEmployeeRecord,
} from './employees.service'
import { employeeDocumentsRouter } from './employee-documents'
import { employeeOptionsRouter } from './employee-options'

export const employeesRouter = Router()
employeesRouter.use(authenticate, clientGate({ allow: 'team-only' }), requireRole('OWNER', 'HR'))
employeesRouter.use(employeeOptionsRouter, employeeDocumentsRouter)

const route =
  (message: string, action: (request: AuthRequest) => Promise<unknown>, created = false) =>
  async (request: AuthRequest, response: Response) => {
    try {
      response.status(created ? 201 : 200).json({ data: await action(request) })
    } catch (error) {
      if (error instanceof EmployeeServiceError) {
        const status = { NOT_FOUND: 404, VALIDATION: 400, CONFLICT: 409, FORBIDDEN: 403 }[
          error.code
        ]
        response.status(status).json({ error: { code: error.code, message: error.message } })
        return
      }
      if (error instanceof HttpError) {
        const { status, code, message: reason } = error
        response.status(status).json({ error: { code, message: reason } })
        return
      }
      logger.error(error, message)
      response.status(500).json({ error: { code: 'INTERNAL', message } })
    }
  }

employeesRouter.get(
  '/',
  route('Failed to list employee records', () => listEmployeeRecords()),
)
employeesRouter.post(
  '/',
  validate(createEmployeeRecordSchema),
  route(
    'Failed to create employee record',
    (req) => createEmployeeRecord(req.body, req.user!.userId),
    true,
  ),
)
employeesRouter.patch(
  '/:userId',
  validate(updateEmployeeRecordSchema),
  route('Failed to update employee record', async (req) => {
    const userId = req.params.userId as string
    // The email lands on the linked account, which a relink may change in the same request.
    if (!(await mayChangeEmail(req.user!, req.body.userId ?? userId, req.body.email))) {
      throw new EmployeeServiceError('FORBIDDEN', OWNER_ONLY_LOGIN_MESSAGE)
    }
    return updateEmployeeRecord(userId, req.body, {
      ...req.user!,
      refreshToken: req.cookies?.refreshToken,
    })
  }),
)
employeesRouter.delete(
  '/:userId',
  route('Failed to delete employee record', (req) =>
    deleteEmployeeRecord(req.params.userId as string, req.user!.userId),
  ),
)
