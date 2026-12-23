// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { HolidayForm } from './holiday-form'
import { HolidaysTab } from './holidays-tab'
const mocks = vi.hoisted(() => ({ roster: vi.fn(), holidays: vi.fn(), mutate: vi.fn() }))
vi.mock('../hooks/use-yearly-attendance', () => ({ useYearlyRoster: mocks.roster }))
vi.mock('../hooks/use-holidays', () => ({
  useHolidays: mocks.holidays,
  useHolidayMutation: () => ({ mutate: mocks.mutate, isPending: false }),
}))
vi.mock('@/shared/components/date-time-picker/date-input', () => ({
  DateInput: (props: React.InputHTMLAttributes<HTMLInputElement>) => <input {...props} />,
}))
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
let root: ReturnType<typeof createRoot> | undefined
let container: HTMLDivElement
async function render(ui: React.ReactNode) {
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
  await act(async () => root!.render(ui))
}
async function select(label: string, optionText: string) {
  await act(async () => {
    container.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!.click()
  })
  const option = Array.from(document.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
    b.textContent?.trim().startsWith(optionText),
  )!
  await act(async () => option.click())
}
afterEach(async () => {
  if (root) await act(async () => root!.unmount())
  document.body.innerHTML = ''
  vi.resetAllMocks()
})
const employee = {
  id: 'u1',
  firstName: 'Sara',
  lastName: 'Kerr',
  role: 'BUILDER',
  status: 'ACTIVE',
}
const initial = { name: 'Company tour', date: '2026-11-02' }
describe('holiday management', () => {
  it('submits a full-day holiday for everyone by default', async () => {
    mocks.roster.mockReturnValue({ data: [], isPending: false })
    const submit = vi.fn((event: React.FormEvent, _body: Record<string, unknown>) =>
      event.preventDefault(),
    )
    await render(<HolidayForm initialValue={initial} submit={submit} busy={false} inputClass="" />)
    await act(async () =>
      container
        .querySelector('form')!
        .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })),
    )
    expect(submit.mock.calls[0][1]).toMatchObject({ ...initial, days: 1, userIds: [] })
  })
  it('requires employee selection before submitting a half holiday', async () => {
    mocks.roster.mockReturnValue({ data: [employee], isPending: false })
    const submit = vi.fn((event: React.FormEvent, _body: Record<string, unknown>) =>
      event.preventDefault(),
    )
    await render(<HolidayForm initialValue={initial} submit={submit} busy={false} inputClass="" />)
    await select('Holiday allowance', 'Half day')
    await select('Holiday recipients', 'Selected employees')
    expect(container.querySelector<HTMLButtonElement>('button[type="submit"]')!.disabled).toBe(true)
    await act(async () =>
      container.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click(),
    )
    await act(async () =>
      container
        .querySelector('form')!
        .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })),
    )
    expect(submit.mock.calls[0][1]).toMatchObject({ ...initial, days: 0.5, userIds: ['u1'] })
  })
  it('preserves partial allowance and selected employees when editing', async () => {
    mocks.roster.mockReturnValue({ data: [employee], isPending: false })
    const submit = vi.fn((event: React.FormEvent, _body: Record<string, unknown>) =>
      event.preventDefault(),
    )
    await render(
      <HolidayForm
        initialValue={{ ...initial, days: 0.5, userIds: ['u1'] }}
        submit={submit}
        busy={false}
        inputClass=""
      />,
    )
    expect(container.querySelector<HTMLInputElement>('input[type="checkbox"]')!.checked).toBe(true)
    await act(async () =>
      container
        .querySelector('form')!
        .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })),
    )
    expect(submit.mock.calls[0][1]).toMatchObject({ days: 0.5, userIds: ['u1'] })
  })
  it('opens the same actions through right click and confirms deletion inline', async () => {
    const holiday = {
      id: 'h1',
      ...initial,
      date: `${new Date().getFullYear()}-11-02`,
      days: 0.5,
      userIds: ['u1'],
    }
    mocks.holidays.mockReturnValue({ data: [holiday], isPending: false, isError: false })
    await render(<HolidaysTab />)
    await act(async () =>
      container
        .querySelector('tbody tr')!
        .dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })),
    )
    await act(async () =>
      [...container.querySelectorAll('button[role="menuitem"]')]
        .find((el) => el.textContent === 'Delete holiday')!
        .dispatchEvent(new MouseEvent('click', { bubbles: true })),
    )
    expect(mocks.mutate).not.toHaveBeenCalled()
    expect(container.querySelector('[role="alert"]')?.textContent).toContain('Company tour')
    await act(async () =>
      container.querySelector<HTMLButtonElement>('[role="alert"] button')!.click(),
    )
    expect(mocks.mutate.mock.calls[0][0]).toEqual({ id: 'h1', remove: true })
  })
})
