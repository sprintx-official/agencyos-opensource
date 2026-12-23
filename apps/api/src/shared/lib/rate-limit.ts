import type { Request, RequestHandler } from 'express'

const SWEEP_EVERY = 1000
const MAX_ENTRIES = 5000

interface Bucket {
  count: number
  resetAt: number
}

function createLimiter({ max, windowMs }: { max: number; windowMs: number }) {
  const buckets = new Map<string, Bucket>()
  let calls = 0

  function sweep(now: number): void {
    for (const [key, bucket] of buckets) {
      if (bucket.resetAt <= now) buckets.delete(key)
    }
  }

  return {
    hit(key: string): boolean {
      const now = Date.now()
      calls += 1
      if (buckets.size > MAX_ENTRIES || calls % SWEEP_EVERY === 0) sweep(now)
      const bucket = buckets.get(key)
      if (!bucket || bucket.resetAt <= now) {
        buckets.set(key, { count: 1, resetAt: now + windowMs })
        return false
      }
      if (bucket.count >= max) return true
      bucket.count += 1
      return false
    },
    size(): number {
      return buckets.size
    },
  }
}

export function rateLimit({
  max,
  windowMs,
  key,
}: {
  max: number
  windowMs: number
  key: (req: Request) => string | undefined
}): RequestHandler {
  const limiter = createLimiter({ max, windowMs })
  return (req, res, next) => {
    const id = key(req)
    if (id && limiter.hit(id)) {
      res.status(429).json({ error: { code: 'RATE_LIMITED', message: 'Too many requests' } })
      return
    }
    next()
  }
}

export const byIp = (req: Request) => req.ip ?? 'unknown'

export const byBodyEmail = (req: Request) =>
  typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : undefined
