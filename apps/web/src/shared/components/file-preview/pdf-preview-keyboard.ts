export function handlePdfPreviewKey(
  event: KeyboardEvent,
  pageCount: number | null,
  onPageChange: (update: (page: number) => number) => void,
  onScaleChange: (update: (scale: number) => number) => void,
) {
  if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return false
  if (event.shiftKey && event.key !== '+') return false
  const target = event.target
  if (
    target instanceof HTMLElement &&
    target.closest('input, textarea, select, [contenteditable="true"]')
  )
    return false

  switch (event.key) {
    case 'PageDown':
    case 'ArrowRight':
      if (!pageCount) return false
      onPageChange((page) => Math.min(pageCount, page + 1))
      break
    case 'PageUp':
    case 'ArrowLeft':
      onPageChange((page) => Math.max(1, page - 1))
      break
    case 'Home':
      onPageChange(() => 1)
      break
    case 'End':
      if (!pageCount) return false
      onPageChange(() => pageCount)
      break
    case '+':
    case '=':
      onScaleChange((scale) => Math.min(2, Number((scale + 0.2).toFixed(1))))
      break
    case '-':
      onScaleChange((scale) => Math.max(0.6, Number((scale - 0.2).toFixed(1))))
      break
    case '0':
      onScaleChange(() => 1)
      break
    default:
      return false
  }
  event.preventDefault()
  return true
}
