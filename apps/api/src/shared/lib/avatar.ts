import { getPresignedUrl } from './storage'
import { logger } from './logger'

const AVATAR_URL_TTL_SECONDS = 24 * 60 * 60

const CACHE_MAX_ENTRIES = 5000
const cache = new Map<string, { url: string; expiresAt: number }>()

function pruneCache(now: number) {
  if (cache.size < CACHE_MAX_ENTRIES) return
  for (const [key, entry] of cache) if (entry.expiresAt <= now) cache.delete(key)
  while (cache.size >= CACHE_MAX_ENTRIES) cache.delete(cache.keys().next().value as string)
}

async function signKey(key: string): Promise<string> {
  const now = Date.now()
  const hit = cache.get(key)
  if (hit && hit.expiresAt - now > 5 * 60 * 1000) return hit.url

  const url = await getPresignedUrl(key, undefined, AVATAR_URL_TTL_SECONDS)
  pruneCache(now)
  cache.set(key, { url, expiresAt: now + AVATAR_URL_TTL_SECONDS * 1000 })
  return url
}

export async function signAvatarUrl(key: string | null | undefined): Promise<string | null> {
  if (!key) return null
  if (key.startsWith('http://') || key.startsWith('https://')) return key
  try {
    return await signKey(key)
  } catch (err) {
    logger.warn({ err, key }, 'Avatar sign failed — returning null')
    return null
  }
}

type UserLike = { avatarUrl?: string | null } | null | undefined

export async function signUserAvatar<T extends UserLike>(user: T): Promise<T> {
  if (!user || !user.avatarUrl) return user
  const signed = await signAvatarUrl(user.avatarUrl)
  return { ...user, avatarUrl: signed } as T
}

export async function signUserAvatars<T extends { avatarUrl?: string | null }>(
  users: T[],
): Promise<T[]> {
  const uniqueKeys = Array.from(
    new Set(users.map((u) => u.avatarUrl).filter((k): k is string => !!k)),
  )
  const signed = await Promise.all(
    uniqueKeys.map(async (k) => [k, await signAvatarUrl(k)] as const),
  )
  const map = new Map(signed)
  return users.map((u) => (u.avatarUrl ? { ...u, avatarUrl: map.get(u.avatarUrl) ?? null } : u))
}

export async function signAllAvatars<T>(value: T): Promise<T> {
  const keys = new Set<string>()
  collectKeys(value, keys)
  if (keys.size === 0) return value
  await Promise.all(Array.from(keys).map((k) => signAvatarUrl(k)))
  return replaceKeys(value) as T
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && (v as object).constructor === Object
}

function isStorageKey(v: string): boolean {
  return !v.startsWith('http://') && !v.startsWith('https://')
}

function collectKeys(value: unknown, out: Set<string>): void {
  if (Array.isArray(value)) {
    for (const v of value) collectKeys(v, out)
    return
  }
  if (!isPlainObject(value)) return
  for (const [k, v] of Object.entries(value)) {
    if (k === 'avatarUrl' && typeof v === 'string' && isStorageKey(v)) out.add(v)
    else collectKeys(v, out)
  }
}

function replaceKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(replaceKeys)
  if (!isPlainObject(value)) return value
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(value)) {
    if (k === 'avatarUrl' && typeof v === 'string' && isStorageKey(v)) {
      const hit = cache.get(v)
      out[k] = hit ? hit.url : null
    } else {
      out[k] = replaceKeys(v)
    }
  }
  return out
}
