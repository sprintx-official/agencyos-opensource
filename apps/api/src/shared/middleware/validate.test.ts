import { describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import type { Request, Response } from 'express'
import { validate } from './validate'

describe('validate middleware', () => {
  it('uses the first validation issue as the response message', () => {
    const req = { body: { internalDeadline: '' } } as Request
    const status = vi.fn().mockReturnThis()
    const json = vi.fn()
    const next = vi.fn()
    const res = { status, json } as unknown as Response

    validate(
      z.object({
        internalDeadline: z.string().min(1, 'Internal deadline is required'),
      }),
    )(req, res, next)

    expect(status).toHaveBeenCalledWith(400)
    expect(json).toHaveBeenCalledWith({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Internal deadline is required',
        details: [{ field: 'internalDeadline', message: 'Internal deadline is required' }],
      },
    })
    expect(next).not.toHaveBeenCalled()
  })
})
