export interface ReadAccessContext {
  role: string
  scopes?: readonly string[]
}

export function hasFullOwnerReadAccess(ctx: ReadAccessContext): boolean {
  return (
    ctx.role === 'OWNER' &&
    !!ctx.scopes?.includes('bd:read') &&
    !ctx.scopes.includes('bd:redact-finance')
  )
}
