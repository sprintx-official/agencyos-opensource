// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const mocks = vi.hoisted(() => ({
  createMeeting: vi.fn(),
  createMeetingSchedule: vi.fn(),
}))
vi.mock('@/shared/lib/auth', () => ({
  useAuthStore: (selector: (state: unknown) => unknown) => selector({ user: { role: 'OWNER' } }),
}))
vi.mock('../api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api')>()),
  ...mocks,
}))

vi.mock('@/shared/lib/api', () => ({
  api: { get: vi.fn(() => Promise.resolve({ data: { data: [] } })) },
}))

vi.mock('@tanstack/react-query', () => ({
  useQuery: () => ({ data: [] }),
  useMutation: (options: { mutationFn: (body?: unknown) => unknown }) => ({
    mutate: options.mutationFn,
    isPending: false,
  }),
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}))

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }))

vi.mock('@/shared/components/modal', () => ({
  Modal: ({ open, children }: { open: boolean; children: React.ReactNode }) =>
    open ? <div data-testid="modal">{children}</div> : null,
}))

vi.mock('@/shared/components/creatable-select', () => ({
  CreatableSelect: () => <div data-testid="creatable-select" />,
}))

vi.mock('@/shared/components/select-menu', () => ({
  SelectMenu: () => <div data-testid="select-menu" />,
}))

vi.mock('./meeting-participant-picker', () => ({
  MeetingParticipantPicker: ({
    participants,
  }: {
    participants: { kind: string; name?: string }[]
  }) => (
    <div data-testid="participants">
      {participants.map((p) => ('name' in p ? p.name : '')).join(',')}
    </div>
  ),
}))

import { MeetingFormDialog } from './meeting-form-dialog'

const roots: Root[] = []

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
})

function render(element: React.ReactElement) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  act(() => root.render(element))
  return container
}

describe('MeetingFormDialog attendee prefill', () => {
  it('adds the given attendee even though the /users list the form loaded does not include them', async () => {
    const container = render(
      <MeetingFormDialog
        open
        onClose={() => {}}
        defaultStartTime="2026-09-03T14:00:00.000Z"
        defaultAttendees={[{ userId: 'user-9', name: 'Henry Brooks' }]}
      />,
    )

    await act(async () => {
      await Promise.resolve()
    })

    expect(container.querySelector('[data-testid="participants"]')?.textContent).toBe(
      'Henry Brooks',
    )
  })

  it('keeps title, time, and attendees when Repeat is selected and creates a series', () => {
    const container = render(
      <MeetingFormDialog
        open
        onClose={() => {}}
        defaultStartTime={new Date(2026, 8, 7, 14, 0).toISOString()}
        defaultEndTime={new Date(2026, 8, 7, 14, 30).toISOString()}
        defaultAttendees={[{ userId: 'user-9', name: 'Henry Brooks' }]}
      />,
    )
    const title = container.querySelector('input[aria-label="Title"]') as HTMLInputElement
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
    act(() => {
      setValue?.call(title, 'Sales sync')
      title.dispatchEvent(new Event('input', { bubbles: true }))
    })
    const repeat = container.querySelector('input[type="checkbox"]') as HTMLInputElement
    expect(repeat.checked).toBe(false)
    act(() => repeat.click())
    expect(title.value).toBe('Sales sync')
    expect(container.textContent).toContain('Repeat on')
    act(() =>
      container
        .querySelector('form')
        ?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })),
    )

    expect(mocks.createMeeting).not.toHaveBeenCalled()
    expect(mocks.createMeetingSchedule).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Sales sync',
        startDate: '2026-09-07',
        startTimeLocal: '14:00',
        durationMinutes: 30,
        workingDays: [1],
        participantUserIds: ['user-9'],
      }),
    )
  })

  it('does not prefill an attendee when editing an existing meeting', async () => {
    const container = render(
      <MeetingFormDialog
        open
        onClose={() => {}}
        defaultAttendees={[{ userId: 'user-9', name: 'Henry Brooks' }]}
        meeting={
          {
            id: 'meeting-1',
            title: 'Existing',
            startTime: '2026-09-03T14:00:00.000Z',
            endTime: '2026-09-03T15:00:00.000Z',
            platform: 'ZOOM',
            meetingType: 'CLIENT_CALL',
            meetingLink: null,
            accountId: null,
            projectId: null,
            attendees: [],
          } as never
        }
      />,
    )

    await act(async () => {
      await Promise.resolve()
    })

    expect(container.querySelector('[data-testid="participants"]')?.textContent).toBe('')
  })
})
