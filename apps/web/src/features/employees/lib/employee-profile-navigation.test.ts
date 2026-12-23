import { describe, expect, it, vi } from 'vitest'
import type { Location, NavigateFunction } from 'react-router'
import { openEmployeeProfile } from './employee-profile-navigation'

describe('openEmployeeProfile', () => {
  it('opens the employee URL over the current location', () => {
    const navigate = vi.fn() as unknown as NavigateFunction
    const location = {
      pathname: '/conversations',
      search: '?channel=abc',
      hash: '',
      state: null,
      key: 'chat',
    } satisfies Location

    openEmployeeProfile(navigate, location, 'employee-1')

    expect(navigate).toHaveBeenCalledWith('/employees/employee-1', {
      state: { backgroundLocation: location },
    })
  })
})
