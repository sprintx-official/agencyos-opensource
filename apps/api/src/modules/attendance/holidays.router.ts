import { Router, type Response } from 'express'
import { createHolidaySchema, updateHolidaySchema } from '@agencyos/validation'
import type { AuthRequest } from '../../shared/middleware/auth'
import { requireRole } from '../../shared/middleware/roles'
import { validate } from '../../shared/middleware/validate'
import { logger } from '../../shared/lib/logger'
import { HttpError } from '../../shared/lib/http-error'
import * as holidays from './holidays.service'

export const holidaysRouter = Router()

const route =
  (message: string, action: (request: AuthRequest) => Promise<unknown>, created = false) =>
  async (request: AuthRequest, response: Response) => {
    try {
      response.status(created ? 201 : 200).json({ data: await action(request) })
    } catch (err) {
      if (err instanceof HttpError) {
        response.status(err.status).json({ error: { code: err.code, message: err.message } })
        return
      }
      logger.error({ err }, message)
      response.status(500).json({ error: { code: 'INTERNAL_ERROR', message } })
    }
  }

const manage = requireRole('OWNER', 'HR')

holidaysRouter.get(
  '/holidays',
  manage,
  route('Failed to list holidays', () => holidays.listHolidays()),
)
holidaysRouter.post(
  '/holidays',
  manage,
  validate(createHolidaySchema),
  route(
    'Failed to create holiday',
    (req) => holidays.createHoliday(req.body, req.user!.userId),
    true,
  ),
)
holidaysRouter.patch(
  '/holidays/:holidayId',
  manage,
  validate(updateHolidaySchema),
  route('Failed to update holiday', (req) =>
    holidays.updateHoliday(String(req.params.holidayId), req.body, req.user!.userId),
  ),
)
holidaysRouter.delete(
  '/holidays/:holidayId',
  manage,
  route('Failed to delete holiday', (req) =>
    holidays.deleteHoliday(String(req.params.holidayId), req.user!.userId),
  ),
)
