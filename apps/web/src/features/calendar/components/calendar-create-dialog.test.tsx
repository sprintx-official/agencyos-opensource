// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

vi.mock('@tanstack/react-query', () => ({
  useQuery: () => ({ data: [], isLoading: false }),
}))

vi.mock('@/features/meetings/components/meeting-form-dialog', () => ({
  MeetingFormDialog: (props: {
    defaultStartTime?: string
    defaultAttendees?: { userId: string; name: string }[]
  }) => (
    <div
      data-testid="meeting-form"
      data-start={props.defaultStartTime ?? ''}
      data-attendees={(props.defaultAttendees ?? []).map((a) => `${a.userId}:${a.name}`).join(',')}
    />
  ),
}))

vi.mock('./event-form-dialog', () => ({
  ReminderFormDialog: (props: { defaultStartTime?: string }) => (
    <div data-testid="reminder-form" data-start={props.defaultStartTime ?? ''} />
  ),
}))

let role = 'OWNER'
vi.mock('@/shared/lib/auth', () => ({
  useAuthStore: (selector: (state: unknown) => unknown) => selector({ user: { role } }),
}))

import { CalendarCreateDialog } from './calendar-create-dialog'

const roots: Root[] = []

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
  role = 'OWNER'
})

function render(element: React.ReactElement) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  act(() => root.render(element))
  return container
}

describe('CalendarCreateDialog', () => {
  it('opens the meeting form by default with the slot and attendee pre-filled, for a role that can create meetings', () => {
    const container = render(
      <CalendarCreateDialog
        slot={{
          startTime: '2026-09-03T14:00:00.000Z',
          attendees: [{ userId: 'user-9', name: 'Henry Brooks' }],
        }}
        onClose={() => {}}
      />,
    )

    const form = container.querySelector('[data-testid="meeting-form"]')
    expect(form?.getAttribute('data-start')).toBe('2026-09-03T14:00:00.000Z')
    expect(form?.getAttribute('data-attendees')).toBe('user-9:Henry Brooks')
    expect([...container.querySelectorAll('button')].map((button) => button.textContent)).toEqual([
      'Meeting',
      'Reminder',
    ])
  })

  it('opens the same meeting form for HR', () => {
    role = 'HR'
    const container = render(
      <CalendarCreateDialog slot={{ startTime: '2026-09-03T14:00:00.000Z' }} onClose={() => {}} />,
    )

    expect(container.querySelector('[data-testid="meeting-form"]')).not.toBeNull()
  })

  it('switches to the reminder form when that option is clicked', () => {
    const container = render(
      <CalendarCreateDialog slot={{ startTime: '2026-09-03T14:00:00.000Z' }} onClose={() => {}} />,
    )
    const reminderTab = [...container.querySelectorAll('button')].find(
      (b) => b.textContent === 'Reminder',
    ) as HTMLButtonElement

    act(() => reminderTab.click())

    expect(container.querySelector('[data-testid="reminder-form"]')).not.toBeNull()
    expect(container.querySelector('[data-testid="meeting-form"]')).toBeNull()
  })

  it('opens straight into the reminder form with no switcher for a role that cannot create meetings or schedules', () => {
    role = 'BUILDER'
    const container = render(
      <CalendarCreateDialog slot={{ startTime: '2026-09-03T14:00:00.000Z' }} onClose={() => {}} />,
    )

    expect(container.querySelectorAll('[role="tablist"], button').length).toBe(0)
    expect(container.querySelector('[data-testid="reminder-form"]')).not.toBeNull()
  })
})
