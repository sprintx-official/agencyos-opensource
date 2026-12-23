import { describe, expect, it } from 'vitest'
import { popoverStyle } from './popover-style'

describe('popoverStyle', () => {
  it('uses React-compatible CSS anchor properties', () => {
    const style = popoverStyle('--attendance-day', 6)

    expect(style).toMatchObject({
      positionAnchor: '--attendance-day',
      '--popover-offset': '6px',
    })
    expect(style).not.toHaveProperty('position-anchor')
  })
})
