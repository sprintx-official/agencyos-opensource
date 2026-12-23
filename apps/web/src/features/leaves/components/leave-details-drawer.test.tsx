// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({ useLeaveDetails: vi.fn() }))
vi.mock('../api', () => state)
import { LeaveDetailsDrawer } from './leave-details-drawer'

globalThis.IS_REACT_ACT_ENVIRONMENT = true
let root: ReturnType<typeof createRoot> | undefined
afterEach(() => {
  act(() => root?.unmount())
  document.body.replaceChildren()
  vi.clearAllMocks()
})

it('shows complete reasons, approvals, and recorded before and after values in an accessible drawer', () => {
  const reason = 'A long reason that should remain readable in full without truncation.'
  state.useLeaveDetails.mockReturnValue({
    data: {
      actorNames: { 'historical-hr': 'Historical HR Name' },
      request: {
        id: 'leave-1',
        userName: 'Ada Lovelace',
        createdAt: '2026-10-01T09:00:00Z',
        status: 'APPROVED',
        type: 'ANNUAL',
        kind: 'FULL_DAY',
        startDate: '2026-10-10',
        endDate: '2026-10-11',
        totalDays: 2,
        reason,
        managerApprovedByName: 'Manager Name',
        managerApprovedById: 'manager-1',
        managerApprovedAt: '2026-10-02T09:00:00Z',
        managerDecisionNote: null,
        approverName: 'HR Name',
        approverId: 'hr-1',
        decidedAt: '2026-10-03T09:00:00Z',
        decisionNote: 'HR decision note',
      },
      history: [
        {
          id: 'created',
          action: 'CREATED',
          description: 'Approved employee leave',
          actorName: 'Admin Creator',
          createdAt: '2026-10-01T09:00:00Z',
          changes: null,
        },
        {
          id: 'event-1',
          description: 'Updated approved leave',
          actorName: 'Editor Name',
          createdAt: '2026-10-04T09:00:00Z',
          changes: [
            { field: 'reason', before: 'Old reason', after: reason },
            { field: 'approverId', before: null, after: 'historical-hr' },
            { field: 'decidedAt', before: null, after: '2026-10-04T12:30:00Z' },
          ],
        },
        {
          id: 'event-2',
          description: 'Older edit',
          actorName: 'Older Editor',
          createdAt: '2026-10-02T09:00:00Z',
          changes: null,
        },
      ],
    },
  })
  const host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  const onClose = vi.fn()
  act(() => root?.render(<LeaveDetailsDrawer requestId="leave-1" onClose={onClose} />))
  const dialog = document.querySelector('[role="dialog"]')!
  expect(dialog.getAttribute('aria-label')).toBe('Leave request details')
  for (const text of [
    reason,
    'Manager Name',
    'HR Name',
    'HR decision note',
    'Editor Name',
    'Old reason',
    'Before',
    'After',
    'not recorded for this older event',
    'Created on behalf of employee by Admin Creator',
    'Historical HR Name',
    new Date('2026-10-04T12:30:00Z').toLocaleString([], { dateStyle: 'medium', timeStyle: 'long' }),
  ])
    expect(dialog.textContent).toContain(text)
  const close = document.querySelector('[aria-label="Close leave details"]') as HTMLButtonElement
  act(() => close.click())
  expect(onClose).toHaveBeenCalledOnce()
})

it('shows a recoverable load error', () => {
  const refetch = vi.fn()
  state.useLeaveDetails.mockReturnValue({ isError: true, error: new Error('Unavailable'), refetch })
  const host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  act(() => root?.render(<LeaveDetailsDrawer requestId="leave-1" onClose={() => {}} />))
  expect(document.querySelector('[role="alert"]')).not.toBeNull()
  const retry = [...document.querySelectorAll('button')].find(
    (button) => button.textContent === 'Retry',
  )!
  act(() => retry.click())
  expect(refetch).toHaveBeenCalledOnce()
})
