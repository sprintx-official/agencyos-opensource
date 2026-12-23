// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { EmployeeRecord } from './types'

const mocks = vi.hoisted(() => ({ get: vi.fn() }))

vi.mock('@/shared/lib/api', () => ({ api: { get: mocks.get } }))
vi.mock('./api/employees', () => ({ useEmployees: vi.fn() }))
vi.mock('./components/employee-create-form', () => ({ EmployeeCreateForm: () => null }))
vi.mock('./components/delete-employee-dialog', () => ({ DeleteEmployeeDialog: () => null }))
vi.mock('./components/employee-context-menu', () => ({ EmployeeContextMenu: () => null }))
vi.mock('./employee-drawer', () => ({ EmployeeDrawer: () => null }))

import { useEmployees } from './api/employees'
import { EmployeesPage } from './index'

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
  mocks.get.mockResolvedValue({ data: { data: [] } })
})

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
})

describe('EmployeesPage', () => {
  it('opens an employee card at its route while retaining the list location', async () => {
    const container = await renderEmployees()

    const card = Array.from(document.body.querySelectorAll<HTMLButtonElement>('button')).find(
      (button) => button.textContent?.includes('Wrong User'),
    )
    await act(async () => card?.click())

    expect(container.querySelector('[data-path]')?.getAttribute('data-path')).toBe(
      '/employees/hr-1',
    )
    expect(
      container.querySelector('[data-background-path]')?.getAttribute('data-background-path'),
    ).toBe('/employees')
  })
})

function LocationProbe() {
  const location = useLocation()
  const background = (location.state as { backgroundLocation?: { pathname?: string } } | null)
    ?.backgroundLocation
  return <div data-path={location.pathname} data-background-path={background?.pathname} />
}

async function renderEmployees() {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })

  await act(async () => {
    root.render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={['/employees']}>
          <Routes>
            <Route
              path="*"
              element={
                <>
                  <LocationProbe />
                  <EmployeesPage />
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
