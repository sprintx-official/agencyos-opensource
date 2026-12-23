// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { SearchableFilterSelect } from './searchable-filter-select'

const options = [
  { value: 'alpha', label: 'Alpha Account' },
  { value: 'beta', label: 'Beta Account' },
]

const roots: Root[] = []

function renderSelect(onChange = vi.fn()) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)

  act(() => {
    root.render(
      <SearchableFilterSelect
        ariaLabel="Filter by client"
        value=""
        options={options}
        placeholder="All clients"
        searchPlaceholder="Search clients…"
        onChange={onChange}
      />,
    )
  })

  return { container, onChange }
}

function setInputValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
  act(() => {
    setter?.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
})

describe('SearchableFilterSelect', () => {
  it('filters options and selects a matching value', () => {
    const { container, onChange } = renderSelect()

    act(() => container.querySelector<HTMLButtonElement>('[aria-haspopup="listbox"]')?.click())
    const input = container.querySelector<HTMLInputElement>('input')
    expect(input?.placeholder).toBe('Search clients…')

    setInputValue(input!, 'BETA')

    expect(container.textContent).not.toContain('Alpha Account')
    expect(container.textContent).toContain('Beta Account')

    act(() => container.querySelector<HTMLButtonElement>('[data-value="beta"]')?.click())

    expect(onChange).toHaveBeenCalledWith('beta')
    expect(container.querySelector('[role="listbox"]')).toBeNull()
  })

  it('offers the placeholder as a clear option', () => {
    const onChange = vi.fn()
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    roots.push(root)

    act(() => {
      root.render(
        <SearchableFilterSelect
          ariaLabel="Filter by client"
          value="alpha"
          options={options}
          placeholder="All clients"
          searchPlaceholder="Search clients…"
          onChange={onChange}
        />,
      )
    })
    act(() => container.querySelector<HTMLButtonElement>('[aria-haspopup="listbox"]')?.click())
    act(() => container.querySelector<HTMLButtonElement>('[data-value=""]')?.click())

    expect(onChange).toHaveBeenCalledWith('')
  })

  it('shows no matches and closes on Escape', () => {
    const { container } = renderSelect()

    act(() => container.querySelector<HTMLButtonElement>('[aria-haspopup="listbox"]')?.click())
    setInputValue(container.querySelector('input')!, 'missing')
    expect(container.textContent).toContain('No matches')

    act(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })))
    expect(container.querySelector('[role="listbox"]')).toBeNull()
  })
})
