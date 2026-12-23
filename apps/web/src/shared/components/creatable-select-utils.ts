type PortalContainer = {
  closest: (selector: string) => Element | null
}

export const CREATABLE_SELECT_DROPDOWN_CLASS =
  'z-[9999] bg-white border border-border rounded-lg shadow-lg max-h-72 overflow-auto'

export function getCreatableSelectPortalTarget<T>(
  container: PortalContainer | null,
  fallback: T,
): Element | T {
  return container?.closest('[role="dialog"]') ?? fallback
}
