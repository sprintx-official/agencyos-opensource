interface ImageContextTarget {
  closest: (selector: string) => { dataset?: { copyImageId?: string } } | null
}

export function getContextMenuImageId(target: EventTarget | null): string | undefined {
  if (!target) return undefined

  const candidate = target as unknown as Partial<ImageContextTarget>
  if (typeof candidate.closest !== 'function') return undefined

  return candidate.closest('[data-copy-image-id]')?.dataset?.copyImageId
}
