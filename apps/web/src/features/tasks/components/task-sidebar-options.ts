export interface NamedOption {
  id: string
  name: string
}

export function withCurrentOption(
  options: NamedOption[],
  currentId: string | null,
  currentName: string | null | undefined,
) {
  if (!currentId || !currentName) return options
  if (options.some((option) => option.id === currentId)) return options
  return [{ id: currentId, name: currentName }, ...options]
}
