export function emptyToNull<T extends Record<string, unknown>>(obj: T, keys: string[]): T {
  const result = { ...obj } as Record<string, unknown>
  for (const key of keys) {
    if (result[key] === '') {
      result[key] = null
    }
  }
  return result as T
}
