// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { TaskInfo, UserInfo } from '@agencyos/types'
import { AssigneeText } from './task-header-assignee'
import { assigneeSearchName } from './task-assignee-name'

const roots: Root[] = []

Element.prototype.scrollIntoView = vi.fn()

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
})

describe('assigneeSearchName', () => {
  it('joins available name parts without extra spaces', () => {
    expect(assigneeSearchName({ firstName: 'John', lastName: null })).toBe('John')
    expect(assigneeSearchName({ firstName: null, lastName: 'Smith' })).toBe('Smith')
    expect(assigneeSearchName({ firstName: 'John', lastName: 'Smith' })).toBe('John Smith')
  })
})

describe('AssigneeText', () => {
  it('renders the assignee photo instead of initials when an avatar exists', () => {
    const { container } = render()

    const img = container.querySelector<HTMLImageElement>('img')
    expect(img?.getAttribute('src')).toBe('https://cdn.test/sam.png')
  })

  it('shows member photos in the list and selects with the keyboard', async () => {
    const onChange = vi.fn()
    const { container } = render({ onChange })

    await act(async () => {
      container.querySelector('button')?.click()
    })

    const listImages = Array.from(document.body.querySelectorAll('img')).map((img) =>
      img.getAttribute('src'),
    )
    expect(listImages).toContain('https://cdn.test/other.png')

    const input = document.body.querySelector<HTMLInputElement>(
      'input[aria-label="Search members"]',
    )
    expect(input).not.toBeNull()

    await act(async () => {
      input?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    })
    await act(async () => {
      input?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
      await Promise.resolve()
    })

    expect(onChange).toHaveBeenCalledWith('user-other')
    expect(document.body.querySelector('[role="listbox"]')).toBeNull()
  })

  it('closes on Escape', async () => {
    const { container } = render()

    await act(async () => {
      container.querySelector('button')?.click()
    })
    expect(document.body.querySelector('[role="listbox"]')).not.toBeNull()

    const input = document.body.querySelector<HTMLInputElement>(
      'input[aria-label="Search members"]',
    )
    await act(async () => {
      input?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    })

    expect(document.body.querySelector('[role="listbox"]')).toBeNull()
  })
})

function render(overrides: { onChange?: (v: string) => void } = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  act(() => {
    root.render(<AssigneeText task={task} users={users} onChange={overrides.onChange ?? vi.fn()} />)
  })
  return { container }
}

const users = [
  {
    id: 'user-assignee',
    firstName: 'Sam',
    lastName: 'Brooks',
    avatarUrl: 'https://cdn.test/sam.png',
    role: 'BUILDER',
    status: 'ACTIVE',
  },
  {
    id: 'user-other',
    firstName: 'Sam',
    lastName: 'Kent',
    avatarUrl: 'https://cdn.test/other.png',
    role: 'BUILDER',
    status: 'ACTIVE',
  },
] as UserInfo[]

const task = {
  id: 'task-1',
  title: 'Untitled Task',
  assignedToId: 'user-assignee',
  assignedTo: users[0],
} as TaskInfo
