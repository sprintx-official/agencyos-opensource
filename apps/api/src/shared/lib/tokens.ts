import jwt from 'jsonwebtoken'
import crypto from 'crypto'

const JWT_SECRET = process.env.JWT_SECRET!
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET!

// Used when signing a new token — exp is not provided, jwt.sign adds it
interface TokenSignPayload {
  userId: string
  role: string
}

// Returned by verify calls — jwt always populates exp after verification
export interface TokenPayload {
  userId: string
  role: string
  exp: number // Always present after verifyAccessToken / verifyRefreshToken
  iat?: number
  jti?: string
  issuedAtMs?: number // Refresh tokens only
}

export function generateAccessToken(payload: TokenSignPayload): string {
  return jwt.sign(payload, JWT_SECRET, {
    expiresIn: (process.env.JWT_ACCESS_EXPIRY || '15m') as jwt.SignOptions['expiresIn'],
  })
}

export function generateRefreshToken(payload: TokenSignPayload): string {
  return jwt.sign({ ...payload, issuedAtMs: Date.now() }, JWT_REFRESH_SECRET, {
    expiresIn: (process.env.JWT_REFRESH_EXPIRY || '7d') as jwt.SignOptions['expiresIn'],
    jwtid: crypto.randomUUID(),
  })
}

export function verifyAccessToken(token: string): TokenPayload {
  const payload = jwt.verify(token, JWT_SECRET) as Partial<TokenPayload> & { kind?: unknown }
  if (typeof payload.userId !== 'string' || typeof payload.role !== 'string' || payload.kind) {
    throw new jwt.JsonWebTokenError('not an access token')
  }
  return payload as TokenPayload
}

export function verifyRefreshToken(token: string): TokenPayload {
  return jwt.verify(token, JWT_REFRESH_SECRET) as TokenPayload
}

export function generateRandomToken(): { raw: string; hash: string } {
  const raw = crypto.randomBytes(32).toString('hex')
  const hash = hashToken(raw)
  return { raw, hash }
}

export function hashToken(raw: string): string {
  return crypto.createHmac('sha256', process.env.JWT_SECRET!).update(raw).digest('hex')
}
