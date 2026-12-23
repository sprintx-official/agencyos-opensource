import type { ZodType } from 'zod'
import type { FilterCondition } from './types'

// URL-safe base64 JSON: survives copy-paste through tools that decode `+` as a space

export function encodeFilters(conditions: FilterCondition[]): string {
  if (conditions.length === 0) return ''
  const json = JSON.stringify(conditions)
  const bytes = new TextEncoder().encode(json)
  let bin = ''
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i])
  return btoa(bin).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_')
}

export function decodeFilters<C extends FilterCondition>(
  raw: string | null,
  schema: ZodType<C[]>,
): C[] {
  if (!raw) return []
  try {
    // Also accept the standard alphabet for older URLs
    const standard = raw.replace(/-/g, '+').replace(/_/g, '/')
    const padded = standard + '==='.slice((standard.length + 3) % 4)
    const bin = atob(padded)
    const bytes = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
    const json = new TextDecoder().decode(bytes)
    const parsed = JSON.parse(json)
    // Drop entries with removed fields/ops so stale URLs don't show fake-active pills
    const result = schema.safeParse(parsed)
    return result.success ? result.data : []
  } catch {
    return []
  }
}
