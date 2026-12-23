import { describe, expect, it } from 'vitest'
import {
  createPageLayout,
  findPageIndex,
  getPageWindow,
  getVisiblePage,
  restoreReadingPosition,
} from './pdf-page-layout'

describe('PDF page layout', () => {
  it('identifies the final page at the bottom even when it is shorter than the viewport', () => {
    const layout = createPageLayout(3, 800, new Map([[2, 0.25]]))
    expect(getVisiblePage(layout, layout.totalHeight - 700, 700)).toBe(3)
  })
  it('reserves all pages but selects a bounded window deep in a long document', () => {
    const layout = createPageLayout(1000, 800, new Map())
    const top = layout.offsets[499] + 100
    const range = getPageWindow(layout, top, 700)
    expect(findPageIndex(layout, top)).toBe(499)
    expect(range).toEqual({ start: 497, end: 501 })
    expect(layout.totalHeight).toBeGreaterThan(1_000_000)
  })

  it('uses measured mixed page sizes and the first page as the estimate', () => {
    const layout = createPageLayout(
      3,
      800,
      new Map([
        [0, 0.75],
        [1, 2],
      ]),
    )
    expect(layout.heights).toEqual([600, 1600, 600])
    expect(layout.offsets).toEqual([0, 616, 2232])
    expect(findPageIndex(layout, 616)).toBe(1)
    expect(findPageIndex(layout, 100_000)).toBe(2)
  })

  it('preserves the current page and relative reading position on zoom and measurement', () => {
    const old = createPageLayout(30, 800, new Map([[0, 1.5]]))
    const top = old.offsets[19] + 300
    const zoomed = createPageLayout(30, 960, new Map([[0, 1.5]]))
    expect(restoreReadingPosition(old, zoomed, top)).toBe(zoomed.offsets[19] + 360)
    const measured = createPageLayout(
      30,
      800,
      new Map([
        [0, 1.5],
        [5, 0.75],
      ]),
    )
    expect(restoreReadingPosition(old, measured, top)).toBe(measured.offsets[19] + 300)
  })
})
