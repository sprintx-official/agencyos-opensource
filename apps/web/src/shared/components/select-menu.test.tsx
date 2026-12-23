// @vitest-environment jsdom

import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/shared/components/popover/popover', () => ({
  Popover: ({ open, children }: { open: boolean; children: ReactNode }) =>
    open ? <div data-testid="popover">{children}</div> : null,
}))

import { SelectMenu } from '@/shared/components/select-menu'

const options = [
  { value: 'bs-cs', label: 'BS Computer Science', group: 'Software & IT' },
  { value: 'ms-se', label: 'MS Software Engineering', group: 'Software & IT' },
  { value: 'bba', label: 'BBA', group: 'Business & Finance' },
]

const roots: Root[] = []

function renderSelect(onChange = vi.fn()) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  roots.push(root)

  act(() => {
    root.render(
      <SelectMenu
        value=""
        options={options}
        onChange={onChange}
        ariaLabel="Degree"
        placeholder="Select degree"
        searchable
        searchPlaceholder="Search degrees…"
      />,
    )
  })

  act(() => container.querySelector<HTMLButtonElement>('[aria-label="Degree"]')?.click())
  return { container, onChange }
}

function typeSearch(input: HTMLInputElement, value: string) {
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

describe('SelectMenu search', () => {
  it('filters grouped options case-insensitively and selects a match', () => {
    const { container, onChange } = renderSelect()
    const input = container.querySelector<HTMLInputElement>('input')

    expect(input?.placeholder).toBe('Search degrees…')
    typeSearch(input!, 'SOFTWARE')

    expect(container.textContent).not.toContain('BS Computer Science')
    expect(container.textContent).toContain('MS Software Engineering')
    expect(container.textContent).toContain('Software & IT')
    expect(container.textContent).not.toContain('Business & Finance')

    const match = [...container.querySelectorAll('button')].find((button) =>
      button.textContent?.includes('MS Software Engineering'),
    )
    act(() => match?.click())

    expect(onChange).toHaveBeenCalledWith('ms-se')
    expect(container.querySelector('input')).toBeNull()
  })

  it('shows an empty state when no degree matches', () => {
    const { container } = renderSelect()
    typeSearch(container.querySelector('input')!, 'aeronautics')

    expect(container.textContent).toContain('No options found')
  })
})
