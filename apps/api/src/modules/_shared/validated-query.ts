import type { Request } from 'express'
import type { z, ZodType } from 'zod'

export function validatedQuery<S extends ZodType>(req: Request, _schema: S): z.infer<S> {
  return req.query as unknown as z.infer<S>
}
