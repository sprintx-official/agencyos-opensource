export function requireId<T>(id: T | null | undefined): T {
  if (id === null || id === undefined) {
    throw new Error('Refusing test cleanup with a missing id: setup did not finish')
  }
  return id
}

export function requireIds<T>(...ids: (T | null | undefined)[]): T[] {
  return ids.map(requireId)
}
