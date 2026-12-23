// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import { AttendanceTrackingTab } from './attendance-tracking-tab'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
const mocks = vi.hoisted(() => ({ mutate: vi.fn() }))
vi.mock('../hooks/use-attendance-tracking', () => ({
  useAttendanceTracking: () => ({
    data: [
      { id: 'u1', firstName: 'Sara', lastName: 'Kerr', status: 'ACTIVE', attendanceTracked: true },
      {
        id: 'u2',
        firstName: 'Ali',
        lastName: 'Kerr',
        status: 'INACTIVE',
        attendanceTracked: false,
      },
    ],
    isPending: false,
    isError: false,
  }),
  useUpdateAttendanceTracking: () => ({ mutate: mocks.mutate, isPending: false }),
}))
vi.mock('@/shared/components/user-avatar', () => ({ UserAvatar: () => null }))
let root: ReturnType<typeof createRoot> | undefined
let container: HTMLDivElement
async function render() {
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
  await act(async () => root!.render(<AttendanceTrackingTab />))
}
afterEach(async () => {
  if (root) await act(async () => root!.unmount())
  document.body.innerHTML = ''
  vi.clearAllMocks()
})
it('shows excluded staff for restoration and toggles only the chosen employee', async () => {
  await render()
  const sara = container.querySelector<HTMLInputElement>(
    'input[aria-label="Track attendance for Sara Kerr"]',
  )!
  const ali = container.querySelector<HTMLInputElement>(
    'input[aria-label="Track attendance for Ali Kerr"]',
  )!
  expect(sara.checked).toBe(true)
  expect(ali.checked).toBe(false)
  expect(container.textContent).toContain('Inactive')
  await act(async () => ali.click())
  expect(mocks.mutate).toHaveBeenCalledWith({ userId: 'u2', attendanceTracked: true })
  await act(async () => sara.click())
  expect(mocks.mutate).toHaveBeenLastCalledWith({ userId: 'u1', attendanceTracked: false })
})
it('searches employee names without dropping excluded people', async () => {
  await render()
  const input = container.querySelector<HTMLInputElement>(
    'input[aria-label="Search attendance preferences"]',
  )!
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, 'ali')
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
  expect(container.querySelectorAll('[role="switch"]')).toHaveLength(1)
  expect(container.textContent).toContain('Ali Kerr')
  expect(container.textContent).not.toContain('Sara Kerr')
})
