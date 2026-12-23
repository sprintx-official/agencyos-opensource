// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter, useLocation } from 'react-router'
import type { PeopleDayDetailDTO, PeopleDayTimeEntry } from '@agencyos/types'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const mocks = vi.hoisted(() => ({
  usePeopleDay: vi.fn(),
}))

vi.mock('../api', () => ({ usePeopleDay: mocks.usePeopleDay }))
vi.mock('@/shared/components/user-avatar', () => ({
  UserAvatar: ({ name }: { name: string }) => <span>{name}</span>,
}))

import { DayDetailDrawer } from './day-detail-drawer'

const roots: Root[] = []
const taskId = '123e4567-e89b-42d3-a456-426614174001'

beforeEach(() => {
  vi.clearAllMocks()
})

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
})

describe('DayDetailDrawer tracked hours', () => {
  it('opens a task title over the current people view', () => {
    renderDrawer(
      entry({
        taskId,
        taskTitle: 'Test tracked task',
        projectName: 'Test project',
      }),
    )

    const link = document.querySelector<HTMLAnchorElement>('a')
    expect(link?.textContent).toBe('Test tracked task')
    expect(link?.getAttribute('href')).toBe(`/tasks/${taskId}`)

    act(() => link?.click())

    const location = document.querySelector<HTMLElement>('[data-location]')
    expect(location?.dataset.pathname).toBe(`/tasks/${taskId}`)
    expect(location?.dataset.backgroundPathname).toBe('/people')
  })

  it('keeps non-task entry titles as plain text', () => {
    renderDrawer(entry({ deliverableName: 'Test deliverable', projectName: 'Test project' }))

    expect(document.body.textContent).toContain('Test deliverable')
    expect(document.querySelector('a')).toBeNull()
  })
})

function entry(overrides: Partial<PeopleDayTimeEntry> = {}): PeopleDayTimeEntry {
  return {
    id: 'entry-1',
    taskId: null,
    hours: 2.7,
    description: null,
    projectName: null,
    deliverableName: null,
    taskTitle: null,
    ...overrides,
  }
}

function renderDrawer(timeEntry: PeopleDayTimeEntry) {
  const data: PeopleDayDetailDTO = {
    user: {
      id: 'user-1',
      firstName: 'Test',
      lastName: 'Member',
      avatarUrl: null,
      role: 'BUILDER',
      status: 'ACTIVE',
    },
    date: '2026-08-31',
    attendance: null,
    timeEntries: [timeEntry],
    workDayStatus: null,
  }
  mocks.usePeopleDay.mockReturnValue({ data, isLoading: false })

  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)

  act(() => {
    root.render(
      <MemoryRouter initialEntries={['/people']}>
        <DayDetailDrawer userId="user-1" date="2026-08-31" onClose={vi.fn()} />
        <LocationProbe />
      </MemoryRouter>,
    )
  })
}

function LocationProbe() {
  const location = useLocation()
  const backgroundLocation = location.state?.backgroundLocation as { pathname?: string } | undefined
  return (
    <span
      data-location
      data-pathname={location.pathname}
      data-background-pathname={backgroundLocation?.pathname}
    />
  )
}
