// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { useGridNavigation, type GridNavigation } from './use-grid-navigation'

function harness(isEditable: (rowId: string, columnId: string) => boolean, enabled = true) {
  const captured: { nav: GridNavigation | null } = { nav: null }
  function Probe() {
    captured.nav = useGridNavigation({
      rowIds: ['r1', 'r2', 'r3'],
      columnIds: ['c1', 'c2'],
      isEditable,
      enabled,
    })
    return null
  }
  const container = document.createElement('div')
  const root = createRoot(container)
  act(() => root.render(<Probe />))
  return {
    get nav() {
      return captured.nav as GridNavigation
    },
    press(key: string) {
      act(() => captured.nav?.onKeyDown({ key, preventDefault: () => {} } as never))
    },
    unmount: () => act(() => root.unmount()),
  }
}

describe('useGridNavigation', () => {
  it('starts with no active cell', () => {
    const h = harness(() => true)
    expect(h.nav.activeCell).toBeNull()
    h.unmount()
  })

  it('moves the active cell down and stops at the last row', () => {
    const h = harness(() => true)
    act(() => h.nav.setActive({ rowId: 'r1', columnId: 'c1' }))
    h.press('ArrowDown')
    expect(h.nav.activeCell).toEqual({ rowId: 'r2', columnId: 'c1' })
    h.press('ArrowDown')
    h.press('ArrowDown')
    expect(h.nav.activeCell).toEqual({ rowId: 'r3', columnId: 'c1' })
    h.unmount()
  })

  it('moves the active cell right and stops at the last column', () => {
    const h = harness(() => true)
    act(() => h.nav.setActive({ rowId: 'r1', columnId: 'c1' }))
    h.press('ArrowRight')
    expect(h.nav.activeCell).toEqual({ rowId: 'r1', columnId: 'c2' })
    h.press('ArrowRight')
    expect(h.nav.activeCell).toEqual({ rowId: 'r1', columnId: 'c2' })
    h.unmount()
  })

  it('opens the editor on Enter when the cell is editable', () => {
    const h = harness(() => true)
    act(() => h.nav.setActive({ rowId: 'r1', columnId: 'c1' }))
    h.press('Enter')
    expect(h.nav.editingCell).toEqual({ rowId: 'r1', columnId: 'c1' })
    h.unmount()
  })

  it('ignores Enter on a derived cell', () => {
    const h = harness((_rowId, columnId) => columnId === 'c2')
    act(() => h.nav.setActive({ rowId: 'r1', columnId: 'c1' }))
    h.press('Enter')
    expect(h.nav.editingCell).toBeNull()
    h.unmount()
  })

  it('Escape closes the editor but keeps the cell active', () => {
    const h = harness(() => true)
    act(() => h.nav.setActive({ rowId: 'r1', columnId: 'c1' }))
    h.press('Enter')
    h.press('Escape')
    expect(h.nav.editingCell).toBeNull()
    expect(h.nav.activeCell).toEqual({ rowId: 'r1', columnId: 'c1' })
    h.unmount()
  })

  it('does not move while an editor is open', () => {
    const h = harness(() => true)
    act(() => h.nav.setActive({ rowId: 'r1', columnId: 'c1' }))
    h.press('Enter')
    h.press('ArrowDown')
    expect(h.nav.activeCell).toEqual({ rowId: 'r1', columnId: 'c1' })
    h.unmount()
  })

  it('does nothing when disabled', () => {
    const h = harness(() => true, false)
    act(() => h.nav.setActive({ rowId: 'r1', columnId: 'c1' }))
    expect(h.nav.activeCell).toBeNull()
    h.unmount()
  })
})
