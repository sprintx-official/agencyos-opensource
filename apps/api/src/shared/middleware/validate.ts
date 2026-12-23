import { Request, Response, NextFunction } from 'express'
import { ZodSchema, ZodError } from 'zod'

export function validate(schema: ZodSchema, target: 'body' | 'params' | 'query' = 'body') {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      if (target === 'params') {
        req.params = schema.parse(req.params) as Record<string, string>
      } else if (target === 'query') {
        // Express 5's req.query is a getter with no setter; reassigning it
        // throws, so shadow it with an own property instead.
        const parsed = schema.parse(req.query)
        Object.defineProperty(req, 'query', {
          value: parsed,
          writable: true,
          configurable: true,
          enumerable: true,
        })
      } else {
        req.body = schema.parse(req.body)
      }
      next()
    } catch (err) {
      if (err instanceof ZodError) {
        const details = err.issues.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        }))
        res.status(400).json({
          error: {
            code: 'VALIDATION_ERROR',
            message: details[0]?.message ?? 'Invalid request data',
            details,
          },
        })
        return
      }
      next(err)
    }
  }
}
