import { expect, it, vi } from 'vitest'
import type { UserSummary } from '@agencyos/types'
import { sortYearlyRoster } from './use-yearly-attendance'
vi.mock('@/shared/lib/api', () => ({ api: {} }))

it('sorts active staff before inactive staff, alphabetically within each group, without clients or input mutation', () => {
  const users = [
    { id: 'inactive-z', firstName: 'Zara', lastName: 'Kerr', status: 'INACTIVE', role: 'BUILDER' },
    { id: 'active-z', firstName: 'Zain', lastName: 'Kerr', status: 'ACTIVE', role: 'HR' },
    { id: 'inactive-a', firstName: 'Ali', lastName: 'Kerr', status: 'INACTIVE', role: 'BUILDER' },
    { id: 'active-a', firstName: 'Adler', lastName: 'Kerr', status: 'ACTIVE', role: 'BUILDER' },
    { id: 'client', firstName: 'Client', lastName: 'Account', status: 'ACTIVE', role: 'CLIENT' },
  ] as UserSummary[]
  expect(sortYearlyRoster(users).map((user) => user.id)).toEqual([
    'active-a',
    'active-z',
    'inactive-a',
    'inactive-z',
  ])
  expect(users[0].id).toBe('inactive-z')
})
