// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { UserInfo } from '@agencyos/types'
import { InlineKanbanTaskCard } from './inline-kanban-task-card'
import { task } from './inline-kanban-task-card.fixture'
import {
  restorePopoverApi,
  stubPopoverApi,
} from '@/shared/components/share-dialog/share-dialog-test-utils'

vi.mock('../api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api')>()),
  listTags: vi.fn().mockResolvedValue({ data: { data: [] } }),
}))

vi.mock('../hooks/use-deliverable-options', () => ({
  useDeliverableOptions: () => [{ id: 'deliverable-1', name: 'Phase 1' }],
}))

const assignableUsers = vi.hoisted(
  () =>
    [
      {
        id: 'user-2',
        firstName: 'Linktarget',
        lastName: 'Tester',
        avatarUrl: null,
        role: 'BUILDER',
        status: 'ACTIVE',
      },
      {
        id: 'user-3',
        firstName: 'Client',
        lastName: 'Tester',
        avatarUrl: null,
        role: 'CLIENT',
        status: 'ACTIVE',
      },
    ] as UserInfo[],
)

vi.mock('../hooks/use-assignable-users', () => ({
  useAssignableUsers: () => assignableUsers,
}))

const roots: Root[] = []
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

beforeEach(stubPopoverApi)

afterEach(() => {
  restorePopoverApi()
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
})

describe('InlineKanbanTaskCard', () => {
  it('dismisses priority with Escape and restores its trigger without saving', async () => {
    const onSave = vi.fn()
    const { container } = renderCard({ onSave })
    const trigger = field(container, 'priority')
    await act(async () => trigger.click())
    expect(button(document.body, 'High')).toBeTruthy()
    await act(async () =>
      document.activeElement?.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
      ),
    )
    expect(
      [...document.body.querySelectorAll('button')].some((b) => b.textContent === 'High'),
    ).toBe(false)
    expect(document.activeElement).toBe(trigger)
    expect(onSave).not.toHaveBeenCalled()
  })

  it('dismisses priority when another field is clicked without choosing an option', async () => {
    const onSave = vi.fn()
    const { container } = renderCard({ onSave })
    await act(async () => button(container, 'Card details').click())
    await act(async () => field(container, 'priority').click())
    await act(async () => {
      field(container, 'assignee').dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }))
      field(container, 'assignee').click()
    })
    expect(document.querySelector('input[aria-label="Search assignees"]')).not.toBeNull()
    expect(
      [...document.body.querySelectorAll('button')].some((b) => b.textContent === 'High'),
    ).toBe(false)
    expect(onSave).not.toHaveBeenCalled()
  })

  it('saves a quick due date without opening the task', async () => {
    const onOpen = vi.fn()
    const onSave = vi.fn().mockResolvedValue(undefined)
    const { container } = renderCard({ onOpen, onSave })
    await act(async () => button(container, 'Card details').click())

    await act(async () => {
      field(container, 'dueDate').click()
    })
    await act(async () => {
      const shortcut = [
        ...document.querySelectorAll<HTMLButtonElement>('.date-picker-shortcuts button'),
      ].find((button) => button.firstElementChild?.textContent === 'Tomorrow')
      expect(document.querySelector('[data-date-time-picker-panel]')).not.toBeNull()
      shortcut!.click()
      await Promise.resolve()
    })

    expect(onSave).toHaveBeenCalledWith(
      'task-1',
      expect.objectContaining({ dueDate: expect.any(String) }),
    )
    expect(onOpen).not.toHaveBeenCalled()
  })

  it('commits the exact calendar day typed in the shared picker on Enter', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined)
    const { container } = renderCard({ onSave })
    await act(async () => button(container, 'Card details').click())

    await act(async () => field(container, 'dueDate').click())
    const input = document.body.querySelector<HTMLInputElement>('input[aria-label="Date"]')
    expect(input).not.toBeNull()

    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
      setter?.call(input, '2026-10-06')
      input?.dispatchEvent(new Event('input', { bubbles: true }))
    })
    expect(onSave).not.toHaveBeenCalled()

    await act(async () => {
      input?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
      await Promise.resolve()
    })

    expect(onSave).toHaveBeenCalledWith('task-1', { dueDate: '2026-10-06' })
  })

  it('opens the task when its title is clicked', async () => {
    const onOpen = vi.fn()
    const { container } = renderCard({ onOpen })

    await act(async () => {
      button(container, `Open task: ${task.title}`).click()
    })

    expect(onOpen).toHaveBeenCalledOnce()
  })

  it('keeps empty secondary fields behind card details', async () => {
    const { container } = renderCard({ task: { ...task, timeEstimate: null } })
    expect(container.querySelector('[data-kanban-field="timeEstimate"]')).toBeNull()
    expect(container.querySelector('[data-kanban-field="timeLogged"]')).toBeNull()
    expect(container.querySelector('[data-kanban-field="deliverable"]')).toBeNull()
    await act(async () => button(container, 'Card details').click())
    expect(field(container, 'timeEstimate')).toBeTruthy()
    expect(field(container, 'timeLogged')).toBeTruthy()
    expect(field(container, 'deliverable').textContent).toContain('No deliverable')
  })

  it('shows the project and deliverable rows so both can be updated', () => {
    const { container } = renderCard()
    expect(field(container, 'project').textContent).toContain('AgencyOS')
    expect(container.querySelector('[data-kanban-field="deliverable"]')).toBeNull()

    const withDeliverable = renderCard({
      task: {
        ...task,
        deliverableId: 'deliverable-1',
        deliverable: { id: 'deliverable-1', name: 'Phase 1' },
      },
    })
    expect(field(withDeliverable.container, 'deliverable').textContent).toContain('Phase 1')
  })

  it('lets you assign a project when the task has none', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined)
    const { container } = renderCard({
      onSave,
      projects: [{ id: 'project-9', name: 'New project' }] as never,
      task: { ...task, projectId: null, project: null, deliverableId: null },
    })

    expect(container.querySelector('[data-kanban-field="project"]')).toBeNull()
    await act(async () => button(container, 'Card details').click())
    expect(field(container, 'project').textContent).toContain('No project')
    expect(container.querySelector('[data-kanban-field="deliverable"]')).toBeNull()

    await act(async () => field(container, 'project').click())
    await chooseSelect('Project', 'project-9')
    await act(async () => {
      button(document.body, 'Save').click()
      await Promise.resolve()
    })

    expect(onSave).toHaveBeenCalledWith('task-1', {
      projectId: 'project-9',
      deliverableId: null,
    })
  })

  it('clears the deliverable when the project changes', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined)
    const { container } = renderCard({
      onSave,
      projects: [{ id: 'project-2', name: 'Other project' }] as never,
      task: {
        ...task,
        deliverableId: 'deliverable-1',
        deliverable: { id: 'deliverable-1', name: 'Phase 1' },
      },
    })

    await act(async () => field(container, 'project').click())
    await chooseSelect('Project', 'project-2')
    await act(async () => {
      button(document.body, 'Save').click()
      await Promise.resolve()
    })

    expect(onSave).toHaveBeenCalledWith('task-1', {
      projectId: 'project-2',
      deliverableId: null,
    })
  })

  it('saves a deliverable from the card', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined)
    const { container } = renderCard({
      onSave,
      task: {
        ...task,
        deliverableId: 'deliverable-2',
        deliverable: { id: 'deliverable-2', name: 'Phase 2' },
      },
    })

    await act(async () => field(container, 'deliverable').click())
    await chooseSelect('Deliverable', 'deliverable-1')
    await act(async () => {
      button(document.body, 'Save').click()
      await Promise.resolve()
    })

    expect(onSave).toHaveBeenCalledWith('task-1', {
      projectId: 'project-1',
      deliverableId: 'deliverable-1',
    })
  })

  it('hides an empty date until expanded', async () => {
    const { container } = renderCard({
      task: { ...task, startDate: null, dueDate: '2026-09-05' },
    })

    expect(container.querySelector('[data-kanban-field="startDate"]')).toBeNull()
    await act(async () => button(container, 'Card details').click())
    expect(field(container, 'startDate').textContent).toContain('No date')
    expect(field(container, 'dueDate').textContent).toContain('Sep 5')
  })

  it('colors an overdue due date and leaves the start date neutral', () => {
    const { container } = renderCard({
      task: { ...task, startDate: '2026-09-05', dueDate: '2020-01-01' },
    })

    expect(field(container, 'dueDate').querySelector('[data-date-value]')?.className).toContain(
      'text-tag-red-text',
    )
    expect(field(container, 'startDate').querySelector('[data-date-value]')?.className).toContain(
      'text-ink',
    )
  })

  it('shows a colored flag on each option in the priority menu', async () => {
    const { container } = renderCard()

    await act(async () => field(container, 'priority').click())

    for (const label of ['High', 'Medium', 'Low']) {
      expect(button(document.body, label).querySelector('[data-priority-flag]')).not.toBeNull()
    }
    expect(button(document.body, 'Medium').className).toContain('text-tag-amber-text')
  })

  it('filters a fixed-height assignee menu by name', async () => {
    const { container } = renderCard()
    await act(async () => button(container, 'Card details').click())

    await act(async () => field(container, 'assignee').click())
    const search = document.body.querySelector<HTMLInputElement>(
      'input[aria-label="Search assignees"]',
    )
    expect(search).not.toBeNull()

    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
      setter?.call(search, 'client')
      search?.dispatchEvent(new Event('input', { bubbles: true }))
    })

    const panel = document.body.querySelector<HTMLElement>('[data-assignee-menu]')
    expect(panel?.className).toContain('h-56')
    expect(panel?.textContent).toContain('Client Tester')
    expect(panel?.textContent).not.toContain('Linktarget Tester')
  })

  it('opens the tag menu in a portal and closes it on the second row click', async () => {
    const { container } = renderCard()
    await act(async () => button(container, 'Card details').click())
    const tagTrigger = button(container, '+ Tag')

    await act(async () => tagTrigger.click())
    const menu = document.body.querySelector<HTMLElement>('[data-tag-picker-menu]')
    expect(menu).not.toBeNull()
    expect(container.contains(menu)).toBe(false)

    await act(async () => tagTrigger.click())
    expect(document.body.querySelector('[data-tag-picker-menu]')).toBeNull()
  })
})

function renderCard(props: Partial<React.ComponentProps<typeof InlineKanbanTaskCard>> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  act(() => {
    root.render(
      <QueryClientProvider client={new QueryClient()}>
        <InlineKanbanTaskCard
          task={task}
          projects={[]}
          canEdit
          onOpen={vi.fn()}
          onSave={vi.fn().mockResolvedValue(undefined)}
          onTagsChanged={vi.fn()}
          {...props}
        />
      </QueryClientProvider>,
    )
  })
  return { container }
}

function button(container: ParentNode, label: string): HTMLButtonElement {
  const element = Array.from(container.querySelectorAll('button')).find(
    (candidate) =>
      candidate.getAttribute('aria-label') === label || candidate.textContent === label,
  )
  if (!element) throw new Error(`Missing button: ${label}`)
  return element as HTMLButtonElement
}

async function chooseSelect(label: 'Project' | 'Deliverable', value: string) {
  const optionText: Record<string, string> = {
    'project-9': 'New project',
    'project-2': 'Other project',
    'deliverable-1': 'Phase 1',
  }
  await act(async () =>
    document.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!.click(),
  )
  const option = [...document.querySelectorAll<HTMLButtonElement>('button')].find(
    (node) => node.getAttribute('aria-label') !== label && node.textContent === optionText[value],
  )
  if (!option) throw new Error(`Missing ${label} option: ${value}`)
  await act(async () => option.click())
}

function field(container: ParentNode, name: string): HTMLElement {
  const element = container.querySelector<HTMLElement>(`[data-kanban-field="${name}"]`)
  if (!element) throw new Error(`Missing field: ${name}`)
  return element
}
