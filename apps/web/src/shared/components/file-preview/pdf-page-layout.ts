export interface PdfPageLayout {
  offsets: number[]
  heights: number[]
  totalHeight: number
}

export function createPageLayout(
  count: number,
  width: number,
  ratios: ReadonlyMap<number, number>,
): PdfPageLayout {
  const offsets: number[] = []
  const heights: number[] = []
  const estimatedRatio = ratios.get(0) ?? Math.SQRT2
  let totalHeight = 0
  for (let index = 0; index < count; index++) {
    offsets.push(totalHeight)
    const height = Math.max(1, width * (ratios.get(index) ?? estimatedRatio))
    heights.push(height)
    totalHeight += height + (index < count - 1 ? 16 : 0)
  }
  return { offsets, heights, totalHeight }
}

export function findPageIndex(layout: PdfPageLayout, top: number) {
  let low = 0
  let high = layout.offsets.length - 1
  while (low < high) {
    const middle = Math.ceil((low + high) / 2)
    if (layout.offsets[middle] <= top) low = middle
    else high = middle - 1
  }
  return low
}

export function getPageWindow(layout: PdfPageLayout, top: number, viewportHeight: number) {
  return {
    start: Math.max(0, findPageIndex(layout, top) - 2),
    end: Math.min(layout.offsets.length - 1, findPageIndex(layout, top + viewportHeight) + 2),
  }
}

export function getVisiblePage(layout: PdfPageLayout, top: number, viewportHeight: number) {
  if (top + viewportHeight >= layout.totalHeight - 1) return layout.heights.length
  return findPageIndex(layout, top + 1) + 1
}

export function restoreReadingPosition(previous: PdfPageLayout, next: PdfPageLayout, top: number) {
  if (!previous.heights.length || !next.heights.length) return 0
  const index = Math.min(findPageIndex(previous, top), next.heights.length - 1)
  const fraction = (top - previous.offsets[index]) / previous.heights[index]
  return next.offsets[index] + fraction * next.heights[index]
}
