import { describe, expect, it } from 'vitest'
import { moveItem, moveTarget } from './portfolio-list-order'

describe('portfolio list order', () => {
  it('moves items and clamps targets to the list bounds', () => {
    expect(moveItem(['a', 'b', 'c'], 2, 0)).toEqual(['c', 'a', 'b'])
    expect(moveItem(['a', 'b', 'c'], 0, 9)).toEqual(['b', 'c', 'a'])
    expect(moveTarget(0, 3, 'up')).toBe(0)
    expect(moveTarget(2, 3, 'down')).toBe(2)
    expect(moveTarget(1, 3, 'bottom')).toBe(2)
    expect(moveTarget(1, 3, 'top')).toBe(0)
  })
})
