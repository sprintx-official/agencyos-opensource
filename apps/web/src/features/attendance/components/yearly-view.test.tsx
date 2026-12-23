// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { YearlyAttendanceDTO } from '@agencyos/types'
import { YearlyView } from './yearly-view'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const mocks = vi.hoisted(() => ({ report: vi.fn(), roster: vi.fn(), role: 'HR' }))
vi.mock('@/shared/lib/auth', () => ({
  useAuthStore: (selector: (state: { user: { role: string } }) => unknown) =>
    selector({ user: { role: mocks.role } }),
}))
vi.mock('./add-attendance-modal', () => ({
  AddAttendanceModal: ({
    defaultUserId,
    defaultDate,
    lockUser,
  }: {
    defaultUserId: string
    defaultDate: string
    lockUser: boolean
  }) => (
    <div data-testid="attendance-form">
      {defaultUserId}:{defaultDate}:{String(lockUser)}
    </div>
  ),
}))
vi.mock('./mark-leave-modal', () => ({
  MarkLeaveModal: ({ userId, date }: { userId: string; date: string }) => (
    <div data-testid="leave-form">
      {userId}:{date}
    </div>
  ),
}))
vi.mock('../hooks/use-yearly-attendance', () => ({
  useYearlyAttendance: mocks.report,
  useYearlyRoster: mocks.roster,
}))
const summary = {
  holidays: 0,
  casual: 0.5,
  sick: 0,
  annual: 0,
  other: 0,
  unpaid: 0,
  halfDay: 0.5,
  shortLeave: 0,
  totalLeave: 0.5,
  workedDays: 1,
  late: 0,
  absent: 0,
  missedCheckouts: 0,
}
const data: YearlyAttendanceDTO = {
  year: 2026,
  user: {
    id: 'u1',
    firstName: 'Hafiz',
    lastName: 'Adler',
    role: 'BUILDER',
    status: 'ACTIVE',
    avatarUrl: null,
  },
  joiningDate: '2024-10-01',
  hasShift: true,
  summary,
  months: [
    {
      month: '2026-01',
      summary,
      days: [
        {
          date: '2026-01-01',
          netMs: 0,
          officeMs: 0,
          remoteMs: 0,
          status: null,
          leaveReason: null,
          scheduled: true,
          state: 'LEAVE',
          expectedStart: null,
          expectedEnd: null,
          record: null,
          notEmployed: false,
          leave: {
            type: 'CASUAL',
            kind: 'HALF_DAY',
            isUnpaid: false,
            reason: 'Appointment',
            half: 'FIRST',
            shortStart: null,
            shortEnd: null,
          },
        },
      ],
    },
  ],
}
let root: ReturnType<typeof createRoot> | undefined
let container: HTMLDivElement
async function render(team = false) {
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
  await act(async () => root!.render(<YearlyView team={team} />))
}
afterEach(async () => {
  if (root) await act(async () => root!.unmount())
  document.body.innerHTML = ''
  vi.resetAllMocks()
})
function setup() {
  mocks.role = 'HR'
  mocks.roster.mockReturnValue({ data: [data.user], isPending: false, isError: false })
  mocks.report.mockReturnValue({ data, isPending: false, isError: false, refetch: vi.fn() })
}
describe('yearly view', () => {
  it('shows employee calendar and opens approved partial-leave details', async () => {
    setup()
    await render()
    expect(container.textContent).toContain('Hafiz Adler')
    expect(container.textContent).toContain('Monthly breakdown')
    const day = container.querySelector<HTMLButtonElement>('button[aria-label*="2026-01-01"]')!
    expect(day).not.toBeNull()
    await act(async () => day.click())
    expect(document.body.textContent).toContain('Appointment')
    expect(document.body.textContent).toContain('First half')
    expect(container.querySelector('button[aria-label="Employee"]')).toBeNull()
  })
  it('lets HR choose a member and navigate the year', async () => {
    setup()
    await render(true)
    expect(container.querySelector('button[aria-label="Employee"]')).not.toBeNull()
    await act(async () =>
      container.querySelector<HTMLButtonElement>('button[aria-label="Previous year"]')!.click(),
    )
    expect(mocks.report.mock.lastCall?.[0]).toBe(new Date().getFullYear() - 1)
    expect(mocks.report.mock.lastCall?.[1]).toBe('u1')
  })
  it('shows errors with retry instead of empty totals', async () => {
    setup()
    const refetch = vi.fn()
    mocks.report.mockReturnValue({ isError: true, isPending: false, refetch })
    await render()
    expect(container.textContent).toContain('Could not load')
    await act(async () =>
      [...container.querySelectorAll('button')]
        .find((button) => button.textContent === 'Try again')!
        .click(),
    )
    expect(refetch).toHaveBeenCalledOnce()
    expect(container.textContent).not.toContain('Monthly breakdown')
  })
  it('announces loading while the report is pending', async () => {
    setup()
    mocks.report.mockReturnValue({ isPending: true, isError: false })
    await render()
    expect(container.querySelector('[role="status"]')?.textContent).toContain(
      'Loading yearly report',
    )
    expect(container.textContent).not.toContain('Monthly breakdown')
  })

  it('shows a roster empty state without exposing a self report in team mode', async () => {
    setup()
    mocks.roster.mockReturnValue({ data: [], isPending: false, isError: false })
    await render(true)
    expect(container.textContent).toContain('No employees available')
    expect(mocks.report.mock.lastCall?.[2]).toBe(false)
    expect(container.textContent).not.toContain('Monthly breakdown')
  })
})

it.each(['HR', 'OWNER'])(
  'lets %s manage the selected employee leave from the yearly calendar',
  async (role) => {
    setup()
    mocks.role = role
    await render(true)
    const day = container.querySelector<HTMLButtonElement>('button[aria-label*="2026-01-01"]')!
    expect(day.className).toContain('bg-orange-600')
    expect(day.textContent).toBe('½')
    await act(async () =>
      day.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })),
    )
    const action = [...container.querySelectorAll('button')].find(
      (button) => button.textContent === 'Update leave…',
    )!
    expect(action).toBeDefined()
    await act(async () => action.click())
    expect(container.querySelector('[data-testid="leave-form"]')?.textContent).toBe('u1:2026-01-01')
  },
)
it.each([
  { team: false, role: 'HR' },
  { team: true, role: 'BUILDER' },
])('keeps leave actions hidden for $role with team=$team', async ({ team, role }) => {
  setup()
  mocks.role = role
  await render(team)
  await act(async () =>
    container.querySelector<HTMLButtonElement>('button[aria-label*="2026-01-01"]')!.click(),
  )
  expect(container.textContent).not.toContain('Update leave…')
  expect(container.textContent).not.toContain('Add leave…')
})

it('searches employees and selects an inactive employee without offering an empty option', async () => {
  setup()
  mocks.roster.mockReturnValue({
    data: [data.user, { ...data.user, id: 'u2', firstName: 'Zara', status: 'INACTIVE' }],
    isPending: false,
    isError: false,
  })
  await render(true)
  await act(async () =>
    container.querySelector<HTMLButtonElement>('button[aria-label="Employee"]')!.click(),
  )
  expect(document.querySelectorAll('[role="option"]')).toHaveLength(2)
  const input = document.querySelector<HTMLInputElement>('input[role="combobox"]')!
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, 'zara')
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
  const options = [...document.querySelectorAll<HTMLButtonElement>('[role="option"]')]
  expect(options).toHaveLength(1)
  expect(options[0].textContent).toContain('Zara Adler (Inactive)')
  await act(async () => options[0].click())
  expect(mocks.report.mock.lastCall?.[1]).toBe('u2')
})

it.each(['HR', 'OWNER'])(
  'lets %s add attendance for the selected employee and date',
  async (role) => {
    setup()
    mocks.role = role
    await render(true)
    await act(async () =>
      container.querySelector<HTMLButtonElement>('button[aria-label*="2026-01-01"]')!.click(),
    )
    const action = [...container.querySelectorAll('button')].find(
      (button) => button.textContent === 'Add attendance…',
    )!
    expect(action).toBeDefined()
    await act(async () => action.click())
    expect(container.querySelector('[data-testid="attendance-form"]')?.textContent).toBe(
      'u1:2026-01-01:true',
    )
  },
)
it.each([
  { team: false, role: 'HR' },
  { team: true, role: 'BUILDER' },
])('hides attendance creation for $role with team=$team', async ({ team, role }) => {
  setup()
  mocks.role = role
  await render(team)
  await act(async () =>
    container.querySelector<HTMLButtonElement>('button[aria-label*="2026-01-01"]')!.click(),
  )
  expect(container.textContent).not.toContain('Add attendance…')
})
it.each(['existing', 'future', 'not-employed'])(
  'hides attendance creation on %s days',
  async (kind) => {
    setup()
    const original = data.months[0].days[0]
    const day = {
      ...original,
      record:
        kind === 'existing'
          ? { id: 'r1', breaks: [], segments: [], totals: { netMs: 0 }, status: 'NO_SHOW' }
          : null,
      date: kind === 'future' ? '2099-01-01' : original.date,
      notEmployed: kind === 'not-employed',
    }
    mocks.report.mockReturnValue({
      data: { ...data, months: [{ ...data.months[0], days: [day] }] },
      isPending: false,
      isError: false,
    })
    await render(true)
    await act(async () =>
      container.querySelector<HTMLButtonElement>(`button[aria-label*="${day.date}"]`)!.click(),
    )
    expect(container.textContent).not.toContain('Add attendance…')
  },
)
