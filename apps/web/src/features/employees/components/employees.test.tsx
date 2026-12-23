// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { api } from '@/shared/lib/api'
import { EmployeeShift } from './employee-shift'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { EmployeeCreateForm } from './employee-create-form'
import { DeleteEmployeeDialog } from './delete-employee-dialog'
import { EmployeeDetail } from './employee-detail'
import { EmployeeEditForm } from './employee-edit-form'
import { EmployeeContextMenu } from './employee-context-menu'
import { EmployeeRow } from './employee-row'
import type { EmployeeRecord } from '../types'

vi.mock('@/shared/lib/api', () => ({
  api: { post: vi.fn(), patch: vi.fn(), delete: vi.fn(), get: vi.fn() },
  extractErrorMessage: (_error: unknown, fallback: string) => fallback,
}))

vi.mock('@/shared/components/modal/modal', () => ({
  Modal: ({ children }: { children: ReactNode }) => children,
}))

describe('EmployeeCreateForm', () => {
  it('separates HR identity fields and collects employment details', () => {
    const queryClient = new QueryClient()
    const markup = renderToStaticMarkup(
      <QueryClientProvider client={queryClient}>
        <EmployeeCreateForm
          users={[{ id: 'user-1', firstName: 'Ayesha', lastName: 'Kerr' }]}
          colleagues={[]}
          onDone={() => {}}
        />
      </QueryClientProvider>,
    )

    expect(markup).toContain('Personal information')
    expect(markup).toContain('Employment')
    expect(markup).toContain('CNIC')
    expect(markup).toContain('NTN')
  })
})

const employee: EmployeeRecord = {
  id: 'hr-1',
  userId: '11111111-1111-4111-8111-111111111111',
  employeeCode: 'SPX001',
  cnic: null,
  ntn: null,
  joiningDate: null,
  department: null,
  employmentType: 'PERMANENT',
  employmentStatus: 'ACTIVE',
  address: null,
  emergencyContactName: null,
  emergencyContactPhone: null,
  reportsToId: null,
  reportsTo: null,
  user: {
    id: '11111111-1111-4111-8111-111111111111',
    firstName: 'Wrong',
    lastName: 'User',
    email: 'wrong@example.com',
    phone: null,
    designation: null,
    avatarUrl: null,
    role: 'BD',
    status: 'ACTIVE',
    shift: null,
  },
}

describe('EmployeeDetail', () => {
  it('offers shift assignment next to the current shift', () => {
    const markup = renderToStaticMarkup(
      <QueryClientProvider client={new QueryClient()}>
        <EmployeeDetail employee={employee} users={[employee.user]} />
      </QueryClientProvider>,
    )

    expect(markup).toContain('No shift assigned')
    expect(markup).toContain('Assign shift')
  })
})

it('saves a selected shift using the employee’s linked user ID', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.mocked(api.get).mockResolvedValue({
    data: { data: [{ id: 'day-shift', name: 'Day shift', startTime: '09:00', endTime: '18:00' }] },
  })
  vi.mocked(api.patch).mockResolvedValue({ data: { data: {} } })
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  const queryClient = new QueryClient()
  const button = (label: string) =>
    [...document.querySelectorAll<HTMLButtonElement>('button')].find(
      (item) => item.textContent?.trim() === label,
    )

  try {
    await act(async () =>
      root.render(
        <QueryClientProvider client={queryClient}>
          <dl>
            <EmployeeShift user={employee.user} />
          </dl>
        </QueryClientProvider>,
      ),
    )
    await act(async () => button('Assign shift')!.click())
    const selector = document.querySelector<HTMLButtonElement>(
      'button[aria-label="Employee shift"]',
    )!
    await vi.waitFor(async () => {
      await act(async () => {})
      expect(selector.disabled).toBe(false)
    })
    await act(async () => selector.click())
    await act(async () => button('Day shift · 09:00–18:00')!.click())
    await act(async () => button('Save shift')!.click())
    expect(api.patch).toHaveBeenCalledWith(`/users/${employee.userId}/shift`, {
      shiftId: 'day-shift',
    })
  } finally {
    await act(async () => root.unmount())
    queryClient.clear()
    container.remove()
    vi.unstubAllGlobals()
    vi.mocked(api.get).mockReset()
    vi.mocked(api.patch).mockReset()
  }
})

describe('EmployeeEditForm', () => {
  it('offers eligible accounts for correcting the linked user', () => {
    const queryClient = new QueryClient()
    const markup = renderToStaticMarkup(
      <QueryClientProvider client={queryClient}>
        <EmployeeEditForm
          employee={employee}
          users={[
            employee.user,
            {
              id: '22222222-2222-4222-8222-222222222222',
              firstName: 'Correct',
              lastName: 'User',
              email: 'correct@example.com',
              phone: null,
              designation: null,
              role: 'BD',
            },
          ]}
          onDone={() => {}}
        />
      </QueryClientProvider>,
    )

    expect(markup).toContain('Linked user account')
    expect(markup).toContain('Correct User')
    expect(markup).toContain('Personal details')
    expect(markup).toContain('Identity and address')
    expect(markup).toContain('Emergency contact')
    expect(markup.indexOf('Save changes')).toBeGreaterThan(-1)
    expect(markup.indexOf('Save changes')).toBeLessThan(markup.indexOf('Personal details'))
  })
})

describe('employee deletion controls', () => {
  it('offers deletion from the employee context menu', () => {
    const markup = renderToStaticMarkup(
      <EmployeeContextMenu position={{ x: 10, y: 10 }} onClose={() => {}} onDelete={() => {}} />,
    )

    expect(markup).toContain('Delete employee record')
  })

  it('confirms that deleting a record preserves the user account', () => {
    const queryClient = new QueryClient()
    const markup = renderToStaticMarkup(
      <QueryClientProvider client={queryClient}>
        <DeleteEmployeeDialog employee={employee} onClose={() => {}} onDeleted={() => {}} />
      </QueryClientProvider>,
    )

    expect(markup).toContain('Delete employee record?')
    expect(markup).toContain('The user account will not be deleted')
    expect(markup).toContain('SPX001')
  })
})

describe('EmployeeRow', () => {
  it('shows identity and status at a glance', () => {
    const markup = renderToStaticMarkup(
      <table>
        <tbody>
          <EmployeeRow employee={employee} onOpen={() => {}} onContextMenu={() => {}} />
        </tbody>
      </table>,
    )

    expect(markup).toContain('Wrong User')
    expect(markup).toContain('SPX001')
    expect(markup).toContain('WU')
  })
})

describe('employee photos', () => {
  it('shows the profile picture when the user has one', () => {
    const markup = renderToStaticMarkup(
      <table>
        <tbody>
          <EmployeeRow
            employee={{
              ...employee,
              user: { ...employee.user, avatarUrl: 'https://cdn.example.com/wrong-user.jpg' },
            }}
            onOpen={() => {}}
            onContextMenu={() => {}}
          />
        </tbody>
      </table>,
    )

    expect(markup).toContain('src="https://cdn.example.com/wrong-user.jpg"')
    expect(markup).toContain('alt="Wrong User"')
  })

  it('falls back to initials when there is no picture', () => {
    const markup = renderToStaticMarkup(
      <table>
        <tbody>
          <EmployeeRow employee={employee} onOpen={() => {}} onContextMenu={() => {}} />
        </tbody>
      </table>,
    )

    expect(markup).not.toContain('<img')
    expect(markup).toContain('WU')
  })
})
