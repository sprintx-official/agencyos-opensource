import express from 'express'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  create: vi.fn(),
  update: vi.fn(),
  find: vi.fn(),
}))

vi.mock('./calendar.service', () => ({
  getTimeline: vi.fn(),
  createCalendarEvent: service.create,
  updateCalendarEvent: service.update,
  softDeleteCalendarEvent: vi.fn(),
  findCalendarEvent: service.find,
}))

process.env.JWT_SECRET = 'test-jwt-secret'
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret'

let server: http.Server
let base: string
let generateAccessToken: typeof import('../../shared/lib/tokens').generateAccessToken
let CalendarError: typeof import('./calendar.assignees').CalendarEventValidationError

beforeAll(async () => {
  ;({ generateAccessToken } = await import('../../shared/lib/tokens'))
  ;({ CalendarEventValidationError: CalendarError } = await import('./calendar.assignees'))
  const { calendarRouter } = await import('./calendar.router')
  const app = express()
  app.use(express.json())
  app.use('/calendar', calendarRouter)
  server = http.createServer(app)
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/calendar`
})

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()))
})

beforeEach(() => vi.clearAllMocks())

describe('calendar event router', () => {
  it('returns calendar assignee validation errors as a bad request', async () => {
    service.create.mockRejectedValue(
      new CalendarError('Selected assignees must be active internal users'),
    )

    const response = await fetch(`${base}/events`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${generateAccessToken({ userId: 'user-1', role: 'OWNER' })}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        title: 'Submit timesheet',
        type: 'REMINDER',
        startTime: '2026-08-22T10:00:00.000Z',
        endTime: '2026-08-22T10:30:00.000Z',
        assigneeIds: ['client-user'],
      }),
    })
    const body = (await response.json()) as { error: { code: string; message: string } }

    expect(response.status).toBe(400)
    expect(body.error).toEqual({
      code: 'VALIDATION_ERROR',
      message: 'Selected assignees must be active internal users',
    })
  })
})
