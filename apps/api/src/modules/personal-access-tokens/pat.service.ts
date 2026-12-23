import bcrypt from 'bcrypt'
import crypto from 'node:crypto'
import { Prisma } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import { logger } from '../../shared/lib/logger'
import type { PatScope } from '@agencyos/types'
import { badRequest, forbidden, notFound } from '../../shared/lib/http-error'

const TOKEN_PREFIX = 'agos_pat_'
const PREFIX_LENGTH = 8
const TOKEN_BYTES = 32
const BCRYPT_COST = 10
const MAX_PREFIX_RETRIES = 3

const BASE62 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz' as const

function toBase62(buf: Buffer): string {
  let n = BigInt('0x' + buf.toString('hex'))
  if (n === 0n) return '0'
  let out = ''
  const base = BigInt(62)
  while (n > 0n) {
    out = BASE62[Number(n % base)] + out
    n = n / base
  }
  return out
}

function generateToken(): { full: string; prefix: string } {
  const random = crypto.randomBytes(TOKEN_BYTES)
  const body = toBase62(random)
  const prefix = body.slice(0, PREFIX_LENGTH).padEnd(PREFIX_LENGTH, '0')
  const full = `${TOKEN_PREFIX}${body}`
  return { full, prefix }
}

export interface CreatePatParams {
  userId: string
  role?: string
  name: string
  scopes: PatScope[]
  expiresAt: Date | null
}

const summarySelect = {
  id: true,
  name: true,
  prefix: true,
  scopes: true,
  lastUsedAt: true,
  expiresAt: true,
  createdAt: true,
} as const

interface PatRow {
  id: string
  name: string
  prefix: string
  scopes: string[]
  lastUsedAt: Date | null
  expiresAt: Date | null
  createdAt: Date
}

function toSummary(row: PatRow) {
  return {
    id: row.id,
    name: row.name,
    prefix: row.prefix,
    scopes: row.scopes,
    lastUsedAt: row.lastUsedAt?.toISOString() ?? null,
    expiresAt: row.expiresAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
  }
}

export async function createPat(params: CreatePatParams) {
  if (params.scopes.includes('finance:read') && params.role !== 'OWNER') {
    throw forbidden('Only owners can create finance tokens')
  }
  if (params.scopes.includes('computer:receive') && params.scopes.length > 1) {
    throw badRequest('INVALID_SCOPES', 'A computer token cannot carry other scopes')
  }

  let lastError: unknown
  for (let attempt = 0; attempt < MAX_PREFIX_RETRIES; attempt++) {
    const { full, prefix } = generateToken()
    const tokenHash = await bcrypt.hash(full, BCRYPT_COST)
    try {
      const row = await prisma.personalAccessToken.create({
        data: {
          userId: params.userId,
          name: params.name,
          prefix,
          tokenHash,
          scopes: params.scopes,
          expiresAt: params.expiresAt,
        },
        select: summarySelect,
      })
      return { token: toSummary(row), fullToken: full }
    } catch (err) {
      // P2002 on the unique prefix: retry with a new token
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        lastError = err
        continue
      }
      throw err
    }
  }
  throw lastError ?? new Error('Failed to generate PAT after retries')
}

export interface PatVerifyResult {
  pat: {
    id: string
    userId: string
    scopes: string[]
  }
  user: {
    id: string
    role: string
  }
}

export async function verifyPat(fullToken: string): Promise<PatVerifyResult | null> {
  if (!fullToken.startsWith(TOKEN_PREFIX)) return null
  const body = fullToken.slice(TOKEN_PREFIX.length)
  if (body.length < PREFIX_LENGTH) return null
  const prefix = body.slice(0, PREFIX_LENGTH)

  const row = await prisma.personalAccessToken.findUnique({
    where: { prefix },
    include: { user: { select: { id: true, role: true, status: true, deletedAt: true } } },
  })
  if (!row) return null
  if (row.user.status !== 'ACTIVE' || row.user.deletedAt) return null
  if (row.revokedAt) return null
  if (row.expiresAt && row.expiresAt.getTime() < Date.now()) return null

  const ok = await bcrypt.compare(fullToken, row.tokenHash)
  if (!ok) return null

  void prisma.personalAccessToken
    .update({
      where: { id: row.id },
      data: { lastUsedAt: new Date() },
    })
    .catch((err: unknown) => logger.warn({ err }, 'pat lastUsedAt update failed'))

  return {
    pat: { id: row.id, userId: row.userId, scopes: row.scopes },
    user: { id: row.user.id, role: row.user.role },
  }
}

export async function listPatsForUser(userId: string) {
  const rows = await prisma.personalAccessToken.findMany({
    where: { userId, revokedAt: null },
    orderBy: { createdAt: 'desc' },
    select: summarySelect,
  })
  return rows.map(toSummary)
}

export async function revokePat(userId: string, patId: string): Promise<void> {
  const result = await prisma.personalAccessToken.updateMany({
    where: { id: patId, userId, revokedAt: null },
    data: { revokedAt: new Date() },
  })
  if (result.count === 0) throw notFound('Token not found')
}

export async function listActivityForPat(userId: string, patId: string, limit: number) {
  const pat = await prisma.personalAccessToken.findFirst({
    where: { id: patId, userId },
    select: { id: true },
  })
  if (!pat) throw notFound('Token not found')
  const rows = await prisma.mcpAuditLog.findMany({
    where: { patId },
    orderBy: { createdAt: 'desc' },
    take: limit,
    select: { id: true, tool: true, ok: true, errorCode: true, durationMs: true, createdAt: true },
  })
  return rows.map((r: (typeof rows)[number]) => ({ ...r, createdAt: r.createdAt.toISOString() }))
}
