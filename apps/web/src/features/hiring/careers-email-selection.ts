import type { BulkCareersEmailImportResult } from './types'

export function toggleCareersEmailSelection(selected: Set<string>, messageId: string): Set<string> {
  const next = new Set(selected)
  if (next.has(messageId)) next.delete(messageId)
  else next.add(messageId)
  return next
}

export function toggleAllCareersEmailSelection(
  selected: Set<string>,
  visibleMessageIds: string[],
): Set<string> {
  const next = new Set(selected)
  const allVisibleSelected =
    visibleMessageIds.length > 0 && visibleMessageIds.every((messageId) => next.has(messageId))
  for (const messageId of visibleMessageIds) {
    if (allVisibleSelected) next.delete(messageId)
    else next.add(messageId)
  }
  return next
}

export function pruneCareersEmailSelection(
  selected: Set<string>,
  visibleMessageIds: string[],
): Set<string> {
  const visible = new Set(visibleMessageIds)
  return new Set([...selected].filter((messageId) => visible.has(messageId)))
}

export function retainFailedCareersEmailSelections(
  selected: Set<string>,
  results: BulkCareersEmailImportResult[],
): Set<string> {
  return new Set(
    results
      .filter((result) => result.status === 'FAILED' && selected.has(result.messageId))
      .map((result) => result.messageId),
  )
}
