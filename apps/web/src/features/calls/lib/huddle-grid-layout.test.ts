import { describe, expect, it } from 'vitest'
import { getHuddleGridLayout } from './huddle-grid-layout'

describe('huddle grid layout', () => {
  it.each([
    [1, 1, 1, 'Grid 1x1'],
    [2, 2, 1, 'Grid 2x1'],
    [5, 3, 2, 'Grid 3x2'],
    [9, 3, 3, 'Grid 3x3'],
    [12, 4, 3, 'Grid 4x3'],
    [18, 5, 4, 'Grid 5x4'],
  ])('maps %i call tiles to a readable matrix', (count, columns, rows, label) => {
    expect(getHuddleGridLayout(count)).toMatchObject({ columns, rows, label })
  })

  it('keeps an empty call in a stable one-by-one matrix', () => {
    expect(getHuddleGridLayout(0)).toMatchObject({ columns: 1, rows: 1, label: 'Grid 1x1' })
  })

  it('keeps the huddle matrix centered in the call stage', () => {
    expect(getHuddleGridLayout(1).centered).toBe(true)
    expect(getHuddleGridLayout(6).centered).toBe(true)
    expect(getHuddleGridLayout(12).centered).toBe(true)
  })
})
