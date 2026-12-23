import crypto from 'node:crypto'
import { prisma } from '../../shared/lib/prisma'
import { logger } from '../../shared/lib/logger'

export interface AuditEntry {
  patId: string
  bearerKind?: 'pat' | 'oauth'
  userId: string
  tool: string
  args: unknown
  ok: boolean
  errorCode?: string
  durationMs: number
}

function stableStringify(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map(stableStringify).join(',')}]`
  }
  if (value !== null && typeof value === 'object') {
    const obj = value as Record<string, unknown>
    const entries = Object.keys(obj)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${stableStringify(obj[key])}`)
    return `{${entries.join(',')}}`
  }
  return JSON.stringify(value ?? null)
}

function hashArgs(args: unknown): string {
  const json = stableStringify(args ?? null)
  return crypto.createHash('sha256').update(json).digest('hex').slice(0, 32)
}

export function writeAuditLog(entry: AuditEntry): void {
  // Fire-and-forget — never block a tool call on audit write.
  void prisma.mcpAuditLog
    .create({
      data: {
        ...(entry.bearerKind === 'oauth' ? { oauthClientId: entry.patId } : { patId: entry.patId }),
        userId: entry.userId,
        tool: entry.tool,
        argsHash: hashArgs(entry.args),
        ok: entry.ok,
        errorCode: entry.errorCode,
        durationMs: entry.durationMs,
      },
    })
    .catch((err: unknown) => {
      logger.warn({ err, tool: entry.tool, patId: entry.patId }, 'mcp audit log write failed')
    })
}
