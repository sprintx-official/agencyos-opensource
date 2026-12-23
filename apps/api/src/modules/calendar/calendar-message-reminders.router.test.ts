import express from 'express'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({ create: vi.fn() }))

vi.mock('./calendar-message-reminders.service', () => ({
  MessageReminderError: class MessageReminderError extends Error {
    constructor(
      readonly code: string,
      message: string,
      readonly status: number,
    ) {
      super(message)
    }
  },
  createMessageReminder: service.create,
}))

process.env.JWT_SECRET = 'test-jwt-secret'
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret'

let server: http.Server
let base: string
let generateAccessToken: typeof import('../../shared/lib/tokens').generateAccessToken
let ReminderError: typeof import('./calendar-message-reminders.service').MessageReminderError

beforeAll(async () => {
  ;({ generateAccessToken } = await import('../../shared/lib/tokens'))
  ;({ MessageReminderError: ReminderError } = await import('./calendar-message-reminders.service'))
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

describe('message reminder router', () => {
  it('creates a reminder as the authenticated builder', async () => {
    service.create.mockResolvedValue({ id: 'event-1', title: 'Message reminder' })

    const response = await request('BUILDER', {
      messageId: 'message-1',
      remindAt: '2026-08-21T12:00:00.000Z',
      assigneeIds: ['user-1', 'user-2'],
    })
    const body = (await response.json()) as { data: { id: string } }

    expect(response.status).toBe(201)
    expect(body.data.id).toBe('event-1')
    expect(service.create).toHaveBeenCalledWith({
      userId: 'user-1',
      role: 'BUILDER',
      messageId: 'message-1',
      remindAt: '2026-08-21T12:00:00.000Z',
      assigneeIds: ['user-1', 'user-2'],
    })
  })

  it('preserves a clear typed service error', async () => {
    service.create.mockRejectedValue(
      new ReminderError('VALIDATION_ERROR', 'Reminder time must be in the future', 400),
    )

    const response = await request('OWNER', {
      messageId: 'message-1',
      remindAt: '2026-08-21T12:00:00.000Z',
      assigneeIds: ['user-1'],
    })
    const body = (await response.json()) as { error: { code: string; message: string } }

    expect(response.status).toBe(400)
    expect(body.error).toEqual({
      code: 'VALIDATION_ERROR',
      message: 'Reminder time must be in the future',
    })
  })

  it('returns field validation errors before calling the service', async () => {
    const response = await request('BD', {
      messageId: 'message-1',
      remindAt: 'not-a-date',
      assigneeIds: [],
    })
    const body = (await response.json()) as { error: { code: string; message: string } }

    expect(response.status).toBe(400)
    expect(body.error.code).toBe('VALIDATION_ERROR')
    expect(body.error.message).toBe('Reminder time is invalid')
    expect(service.create).not.toHaveBeenCalled()
  })
})

function token(role: string): string {
  return generateAccessToken({ userId: 'user-1', role })
}

function request(role: string, body: unknown) {
  return fetch(`${base}/message-reminders`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${token(role)}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify(body),
  })
}
