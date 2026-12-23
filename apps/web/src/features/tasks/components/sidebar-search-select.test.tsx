// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { SidebarSearchSelect } from './sidebar-search-select'

const cleanup: (() => void)[] = []
afterEach(() => cleanup.splice(0).forEach((fn) => fn()))

function mount() {
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  const onChange = vi.fn()
  act(() =>
    root.render(
      <SidebarSearchSelect
        ariaLabel="Task project"
        value="a"
        options={[
          { id: 'a', name: 'Alpha' },
          { id: 'b', name: 'Beta' },
        ]}
        onChange={onChange}
      />,
    ),
  )
  cleanup.push(() => {
    act(() => root.unmount())
    host.remove()
  })
  act(() => host.querySelector('button')!.click())
  return { host, onChange }
}

async function press(target: Element, key: string) {
  await act(async () => {
    target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
  })
}

describe('searchable task project picker', () => {
  it('searches projects and selects the matching result with Enter', async () => {
    const { onChange } = mount()
    const input = document.querySelector('input')!
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, 'beta')
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
    expect(document.querySelector('[role="listbox"]')?.textContent).not.toContain('Alpha')
    await press(input, 'ArrowDown')
    await press(input, 'Enter')
    expect(onChange).toHaveBeenCalledExactlyOnceWith('b')
    expect(document.querySelector('[role="listbox"]')).toBeNull()
  })

  it('closes with Escape and restores trigger focus without selecting', async () => {
    const { host, onChange } = mount()
    await press(document.querySelector('input')!, 'Escape')
    expect(document.querySelector('[role="listbox"]')).toBeNull()
    expect(document.activeElement).toBe(host.querySelector('button'))
    expect(onChange).not.toHaveBeenCalled()
  })

  it('starts ArrowUp at the last project and supports clearing with ArrowDown', async () => {
    const { host, onChange } = mount()
    await press(document.querySelector('input')!, 'ArrowUp')
    await press(document.querySelector('input')!, 'Enter')
    expect(onChange).toHaveBeenCalledExactlyOnceWith('b')
    onChange.mockClear()
    act(() => host.querySelector('button')!.click())
    await press(document.querySelector('input')!, 'ArrowDown')
    await press(document.querySelector('input')!, 'Enter')
    expect(onChange).toHaveBeenCalledExactlyOnceWith('')
  })
})
