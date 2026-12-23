// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, it, vi } from 'vitest'
import type { MeetingInfo } from '../types'
import { MeetingSeriesActions } from './meeting-series-actions'

const mocks = vi.hoisted(() => ({
  skip: vi.fn(),
  update: vi.fn(),
  fetch: vi.fn(),
  role: 'OWNER',
}))

vi.mock('@/shared/lib/auth', () => ({
  useAuthStore: (selector: (state: unknown) => unknown) =>
    selector({ user: { id: 'organizer', role: mocks.role } }),
}))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))
vi.mock('./meeting-schedule-form-dialog', () => ({
  MeetingScheduleFormDialog: ({ schedule }: { schedule: { title: string } }) => (
    <div>Editing {schedule.title}</div>
  ),
}))
vi.mock('../api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api')>()),
  createMeetingScheduleException: mocks.skip,
  updateMeetingSchedule: mocks.update,
  fetchMeetingSchedule: mocks.fetch,
}))

const meeting: MeetingInfo = {
  id: 'meeting-1',
  title: 'Weekly Sales Meeting',
  startTime: '2099-12-07T11:00:00Z',
  endTime: '2099-12-07T11:45:00Z',
  platform: 'OTHER',
  meetingType: 'TEAM_MEETING',
  scheduleId: 'series-1',
  scheduleOccurrenceDate: '2099-12-07',
  createdById: 'organizer',
  createdAt: '2026-12-01T12:00:00Z',
  schedule: {
    agendaText: null,
    createdById: 'organizer',
    workingDays: [1],
    startTimeLocal: '16:00',
    endDate: null,
    timezone: 'Asia/Karachi',
    isActive: true,
  },
}

let root: Root | undefined
let queryClient: QueryClient | undefined
afterEach(() => {
  if (root) act(() => root?.unmount())
  queryClient?.clear()
  document.body.replaceChildren()
  mocks.role = 'OWNER'
  vi.clearAllMocks()
})

function render() {
  const container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
  queryClient = new QueryClient()
  act(() =>
    root?.render(
      <QueryClientProvider client={queryClient!}>
        <MemoryRouter>
          <MeetingSeriesActions meeting={meeting} source={null} />
        </MemoryRouter>
      </QueryClientProvider>,
    ),
  )
}

async function click(label: string) {
  const button = [...document.querySelectorAll('button')]
    .reverse()
    .find((item) => item.textContent === label)
  expect(button).toBeDefined()
  await act(async () => {
    button!.click()
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
}

it('opens the existing series editor with a recurrence summary on the meeting page', async () => {
  mocks.fetch.mockResolvedValue({ title: meeting.title })
  render()

  expect(document.body.textContent).toContain('Every Mon at 16:00 (Asia/Karachi) · No end date')
  await click('Edit series')
  expect(mocks.fetch).toHaveBeenCalledWith('series-1')
  await vi.waitFor(() =>
    expect(document.body.textContent).toContain('Editing Weekly Sales Meeting'),
  )
})

it('skips the occurrence using its stored local date after confirmation', async () => {
  mocks.skip.mockResolvedValue({})
  render()

  await click('Skip this meeting')
  expect(document.body.textContent).toContain('Other dates in the series will still run')
  expect(mocks.skip).not.toHaveBeenCalled()
  await click('Skip this meeting')

  expect(mocks.skip).toHaveBeenCalledExactlyOnceWith({
    scheduleId: 'series-1',
    date: '2099-12-07',
    reason: 'Meeting skipped',
  })
})

it('ends the series only after confirmation and sends no changes to its roster', async () => {
  mocks.update.mockResolvedValue({})
  render()

  await click('End series')
  expect(mocks.update).not.toHaveBeenCalled()
  await click('Cancel')
  expect(mocks.update).not.toHaveBeenCalled()
  await click('End series')
  await click('End series')

  expect(mocks.update).toHaveBeenCalledExactlyOnceWith('series-1', { isActive: false })
})

it('shows a recurrence summary without management actions to other participants', () => {
  mocks.role = 'BUILDER'
  render()

  expect(document.body.textContent).toContain('Recurring meeting')
  expect(document.querySelector('button')).toBeNull()
})
