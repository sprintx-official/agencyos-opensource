import { describe, expect, it } from 'vitest'
import { PANEL_MAX_HEIGHT, PANEL_WIDTH, anchoredPosition } from './user-select-position'

const viewport = { width: 816, height: 900 }
const trigger = { top: 545, bottom: 580, left: 325 }

describe('anchoredPosition', () => {
  it('sits directly under the trigger when the panel fits below', () => {
    expect(anchoredPosition(trigger, 76, viewport).top).toBe(584)
  })

  it('does not flip above for a short panel even when the max height would not fit', () => {
    // 584 + PANEL_MAX_HEIGHT overflows the viewport, but a 76px panel does not.
    expect(trigger.bottom + PANEL_MAX_HEIGHT).toBeGreaterThan(viewport.height)
    expect(anchoredPosition(trigger, 76, viewport).top).toBe(trigger.bottom + 4)
  })

  it('flips above by the real height when the panel genuinely does not fit', () => {
    const lowTrigger = { top: 800, bottom: 835, left: 40 }
    expect(anchoredPosition(lowTrigger, 200, viewport).top).toBe(lowTrigger.top - 200 - 4)
  })

  it('never places the panel off the top of the viewport', () => {
    const trigger = { top: 300, bottom: 335, left: 40 }
    expect(anchoredPosition(trigger, 1000, viewport).top).toBe(8)
  })

  it('keeps the panel inside the left and right edges', () => {
    expect(anchoredPosition({ top: 10, bottom: 40, left: -20 }, 100, viewport).left).toBe(8)
    expect(anchoredPosition({ top: 10, bottom: 40, left: 9999 }, 100, viewport).left).toBe(
      viewport.width - PANEL_WIDTH - 8,
    )
  })
})
