// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { EmployeeRecord } from './types'

const mocks = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn() }))

vi.mock('@/shared/lib/api', () => ({
  api: { get: mocks.get, put: mocks.put },
  extractErrorMessage: (_error: unknown, fallback: string) => fallback,
}))
vi.mock('./api/employees', () => ({ useEmployees: vi.fn() }))
vi.mock('./components/employee-detail', () => ({
  EmployeeDetail: ({
    employee,
    users,
  }: {
    employee: EmployeeRecord
    users: EmployeeRecord['user'][]
  }) => (
    <p>
      Employment for {employee.user.email}; editable users:{' '}
      {users.map((user) => user.firstName).join(', ')}
    </p>
  ),
}))

import { useEmployees } from './api/employees'
import { EmployeeProfileModal } from './employee-profile-modal'

const roots: Root[] = []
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

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(useEmployees).mockReturnValue({ data: [employee], isLoading: false } as ReturnType<
    typeof useEmployees
  >)
  mocks.get.mockResolvedValue({ data: { data: [employee.user] } })
})

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
})

describe('EmployeeProfileModal', () => {
  it('shows the saved profile photo and employment status in the modal header', async () => {
    const avatarUrl = '/profiles/wrong-user.jpg'
    vi.mocked(useEmployees).mockReturnValue({
      data: [{ ...employee, employmentStatus: 'ON_LEAVE', user: { ...employee.user, avatarUrl } }],
      isLoading: false,
    } as ReturnType<typeof useEmployees>)

    await renderProfile(['/employees/hr-1?tab=leave'])
    const header = document.querySelector('[role="dialog"] header')
    expect(header?.querySelector('img[alt="Wrong User"]')?.getAttribute('src')).toBe(avatarUrl)
    expect(header?.textContent).toContain('On leave')
  })

  it('supports moving between employee profile tabs with the keyboard', async () => {
    mocks.get.mockImplementation(async (url: string) => ({
      data: { data: url.startsWith('/attendance/team/month') ? { users: [] } : [employee.user] },
    }))
    await renderProfile(['/employees/hr-1'])
    const overview = document.querySelector<HTMLButtonElement>(
      '[role="tab"][aria-selected="true"]',
    )!
    await act(async () => {
      overview.focus()
      overview.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    })
    const next = document.querySelector('[role="tab"][aria-selected="true"]')
    expect(next?.textContent).toBe('Attendance')
    expect(document.activeElement).toBe(next)
    expect(
      document.querySelector('[role="tabpanel"]:not([hidden])')?.getAttribute('aria-labelledby'),
    ).toBe(next?.id)
  })

  it('shows attendance and leave in separate tabs', async () => {
    mocks.get.mockImplementation(async (url: string) => ({
      data: { data: url.startsWith('/attendance/team/month') ? { users: [] } : [] },
    }))
    await renderProfile(['/employees/hr-1?tab=attendance'])
    expect(document.querySelector('[role="dialog"]')).not.toBeNull()
    expect(document.querySelector('[role="tab"][aria-selected="true"]')?.textContent).toBe(
      'Attendance',
    )
    expect(document.body.textContent).not.toContain('Leave balances')
    const leave = [...document.querySelectorAll<HTMLButtonElement>('[role="tab"]')].find(
      (tab) => tab.textContent === 'Leave',
    )
    await act(async () => leave?.click())
    expect(document.querySelector('[role="tab"][aria-selected="true"]')?.textContent).toBe('Leave')
    expect(document.body.textContent).toContain('Leave balances')
    expect(document.body.textContent).toContain('Leave history')
  })

  it('opens the monthly and yearly attendance reports for the employee in the modal', async () => {
    mocks.get.mockImplementation(async (url: string) => {
      if (url === '/attendance/year') throw new Error('Report unavailable')
      return { data: { data: { users: [] } } }
    })
    await renderProfile(['/employees/hr-1?tab=attendance'])
    expect(mocks.get).toHaveBeenCalledWith(expect.stringContaining(`userId=${employee.userId}`))
    const yearly = [...document.querySelectorAll<HTMLButtonElement>('button')].find(
      (button) => button.textContent === 'Yearly',
    )
    expect(yearly).toBeDefined()
    await act(async () => yearly?.click())
    expect(mocks.get).toHaveBeenCalledWith('/attendance/year', {
      params: { year: expect.any(Number), userId: employee.userId },
    })
  })

  it('shows both CNIC upload slots and an attachment picker in Documents', async () => {
    mocks.get.mockResolvedValue({ data: { data: [] } })
    await renderProfile(['/employees/hr-1?tab=documents'])
    await vi.waitFor(async () => {
      await act(async () => {})
      expect(document.querySelector('input[aria-label="Upload CNIC front"]')).not.toBeNull()
    })
    expect(document.querySelector('input[aria-label="Upload CNIC back"]')).not.toBeNull()
    expect(document.querySelector('input[aria-label="Attach document"]')).not.toBeNull()
    expect(mocks.get).toHaveBeenCalledWith(`/employees/${employee.id}/documents`)
  })

  it('links to the employee’s overview when their joining date is missing', async () => {
    mocks.get.mockImplementation(async (url: string) => ({
      data: { data: url.startsWith('/attendance/team/month') ? { users: [] } : [] },
    }))
    await renderProfile(['/employees/hr-1?tab=leave'])
    const overview = [...document.querySelectorAll('button')].find(
      (button) => button.textContent === 'Go to Overview',
    )
    expect(overview).toBeDefined()
    expect(document.querySelector('[aria-label="Allocation basis"]')).toBeNull()
    await act(async () => overview?.click())
    expect(document.body.textContent).toContain('Employment for wrong@example.com')
  })

  it('saves an anniversary allocation from the employee’s Leave tab', async () => {
    vi.mocked(useEmployees).mockReturnValue({
      data: [{ ...employee, joiningDate: '2026-08-19' }],
      isLoading: false,
    } as ReturnType<typeof useEmployees>)

    const allocation = { id: '', type: 'ANNUAL', totalDays: 0, used: 0, remaining: 0 }
    mocks.get.mockImplementation(async (url: string) => {
      let result: unknown = [employee.user]
      if (url.startsWith('/attendance/team/month')) result = { users: [] }
      if (url.startsWith('/leaves/requests')) result = []
      if (url === '/leaves/anniversary-allocations') {
        result = {
          active: false,
          periodStart: '2026-08-19',
          nextPeriodStart: '2027-08-19',
          allocations: [allocation],
        }
      }
      return { data: { data: result } }
    })
    mocks.put.mockResolvedValue({ data: { data: allocation } })
    await renderProfile(['/employees/hr-1?tab=leave'])
    const totalSelector = 'input[aria-label="Annual total days"]'
    await vi.waitFor(async () => {
      await act(async () => {})
      expect(document.querySelector(totalSelector)).not.toBeNull()
    })
    expect(document.querySelector('[aria-label="Employee"]')).toBeNull()
    const total = document.querySelector<HTMLInputElement>(totalSelector)!
    const used = document.querySelector<HTMLInputElement>('input[aria-label="Annual used days"]')!
    await act(async () => {
      const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
      setValue.call(total, '12')
      total.dispatchEvent(new Event('input', { bubbles: true }))
      setValue.call(used, '2')
      used.dispatchEvent(new Event('input', { bubbles: true }))
    })
    const save = [...document.querySelectorAll('button')].find(
      (button) => button.textContent === 'Save',
    )
    await act(async () => save?.click())
    expect(mocks.put).toHaveBeenCalledWith('/leaves/anniversary-allocations', {
      userId: employee.userId,
      periodStart: '2026-08-19',
      type: 'ANNUAL',
      totalDays: 12,
      used: 2,
    })
  })

  it('toggles the full-screen preview and keeps the selected profile tab', async () => {
    await renderProfile(['/employees/hr-1?tab=documents'])
    const preview = document.querySelector<HTMLButtonElement>(
      'button[aria-label="Full screen preview"]',
    )
    expect(preview).not.toBeNull()
    await act(async () => preview?.click())
    expect(preview?.getAttribute('aria-label')).toBe('Exit full screen preview')
    expect(document.querySelector('[role="tab"][aria-selected="true"]')?.textContent).toBe(
      'Documents',
    )
    await act(async () => preview?.click())
    expect(preview?.getAttribute('aria-label')).toBe('Full screen preview')
  })

  it('returns to the background route after switching tabs in the modal', async () => {
    const container = await renderProfile([
      '/conversations',
      {
        pathname: '/employees/hr-1',
        state: { backgroundLocation: { pathname: '/conversations' } },
      },
    ])

    expect(document.body.querySelector('[role="dialog"]')).not.toBeNull()
    expect(document.body.textContent).toContain('Wrong User')
    expect(document.body.textContent).toContain('Employment for wrong@example.com')
    const next = [...document.querySelectorAll<HTMLButtonElement>('[role="tab"]')].find(
      (tab) => tab.textContent === 'Leave',
    )
    await act(async () => next?.click())
    await act(async () =>
      document
        .querySelector<HTMLButtonElement>('button[aria-label="Close employee profile"]')
        ?.click(),
    )
    expect(container.querySelector('[data-path]')?.getAttribute('data-path')).toBe('/conversations')
  })

  it('opens a direct employee profile URL in the full-page modal', async () => {
    const container = await renderProfile(['/employees/hr-1'])

    expect(document.body.querySelector('[role="dialog"]')).not.toBeNull()
    const close = document.querySelector('button[aria-label="Close employee profile"]')
    expect(close).not.toBeNull()
    expect(close?.textContent?.trim()).toBe('')

    await act(async () =>
      document
        .querySelector<HTMLButtonElement>('button[aria-label="Close employee profile"]')
        ?.click(),
    )

    expect(container.querySelector('[data-path]')?.getAttribute('data-path')).toBe('/employees')
  })

  it('explains when an employee cannot be found', async () => {
    vi.mocked(useEmployees).mockReturnValue({ data: [], isLoading: false } as ReturnType<
      typeof useEmployees
    >)

    await renderProfile(['/employees/missing'])

    expect(document.body.textContent).toContain('Employee not found')
  })

  it('offers unlinked non-client accounts when editing the profile', async () => {
    const linkedEmployee = {
      ...employee,
      id: 'hr-2',
      userId: '22222222-2222-4222-8222-222222222222',
      user: { ...employee.user, id: '22222222-2222-4222-8222-222222222222', firstName: 'Linked' },
    }
    const availableUser = {
      ...employee.user,
      id: '33333333-3333-4333-8333-333333333333',
      firstName: 'Available',
    }
    const ownerUser = {
      ...employee.user,
      id: '44444444-4444-4444-8444-444444444444',
      firstName: 'Owner',
      role: 'OWNER',
    }
    vi.mocked(useEmployees).mockReturnValue({
      data: [employee, linkedEmployee],
      isLoading: false,
    } as ReturnType<typeof useEmployees>)
    mocks.get.mockResolvedValue({
      data: { data: [employee.user, linkedEmployee.user, availableUser, ownerUser] },
    })

    await renderProfile(['/employees/hr-1'])

    await act(async () => {
      await vi.waitFor(() => {
        if (!document.body.textContent?.includes('Available'))
          throw new Error('Users are still loading')
      })
    })

    expect(document.body.textContent).toContain('editable users: Wrong, Available, Owner')
    expect(document.body.textContent).not.toContain('Linked')
  })
})

function LocationProbe() {
  const location = useLocation()
  return <div data-path={location.pathname} />
}

async function renderProfile(initialEntries: Array<string | Record<string, unknown>>) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })

  await act(async () => {
    root.render(
      <QueryClientProvider client={client}>
        <MemoryRouter
          initialEntries={initialEntries as never[]}
          initialIndex={initialEntries.length - 1}
        >
          <Routes>
            <Route path="/employees" element={<LocationProbe />} />
            <Route path="/conversations" element={<LocationProbe />} />
            <Route
              path="/employees/:employeeId"
              element={
                <>
                  <LocationProbe />
                  <EmployeeProfileModal />
                </>
              }
            />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    )
  })

  return container
}
