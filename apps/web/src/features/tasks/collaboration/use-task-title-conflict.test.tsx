// @vitest-environment jsdom

import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useTaskTitleConflict, type TaskTitleConflictState } from './use-task-title-conflict'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let latest: TaskTitleConflictState | null = null
let root: ReturnType<typeof createRoot> | null = null

afterEach(() => {
  if (root) act(() => root?.unmount())
  root = null
  latest = null
})

describe('useTaskTitleConflict', () => {
  it('preserves local and remote title values with explicit recovery', () => {
    const setActiveField = vi.fn()
    const container = document.createElement('div')
    root = createRoot(container)

    function Probe() {
      latest = useTaskTitleConflict('Original title', setActiveField)
      return null
    }

    act(() => root?.render(<Probe />))
    act(() => latest?.onFocus())
    expect(setActiveField).toHaveBeenLastCalledWith('title')

    act(() => latest?.onRemoteTitle('Remote before typing'))
    expect(latest?.draft).toBe('Remote before typing')
    expect(latest?.conflicted).toBe(false)

    act(() => latest?.onChange('My draft'))
    act(() => latest?.onRemoteTitle('Remote after typing'))
    expect(latest).toMatchObject({
      draft: 'My draft',
      latest: 'Remote after typing',
      conflicted: true,
    })

    let kept = ''
    act(() => {
      kept = latest?.keepMine() ?? ''
    })
    expect(kept).toBe('My draft')
    expect(latest?.conflicted).toBe(false)

    act(() => latest?.onChange('Another draft'))
    act(() => latest?.onRemoteTitle('Newest remote'))
    let used = ''
    act(() => {
      used = latest?.useLatest() ?? ''
    })
    expect(used).toBe('Newest remote')
    expect(latest).toMatchObject({
      draft: 'Newest remote',
      latest: null,
      conflicted: false,
    })

    act(() => latest?.onBlur())
    expect(setActiveField).toHaveBeenLastCalledWith(null)
  })
})
