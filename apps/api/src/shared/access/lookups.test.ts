import { describe, expect, it } from 'vitest'
import type { ModuleAccess, ModuleKey } from '@agencyos/types'
import { LOOKUPS } from './lookups'
import { grantFor } from './module-routes'

const only = (key: ModuleKey): ModuleAccess => ({ [key]: 'MANAGE' })

const PROJECT = {
  id: 'p1',
  name: 'Site',
  budget: 5000,
  status: 'ACTIVE',
  account: { id: 'a1', name: 'Acme' },
}
const PERSON = {
  id: 'u1',
  firstName: 'Sam',
  lastName: 'Lee',
  email: 'sam@example.com',
  phone: '555',
  designation: 'Designer',
  role: 'BUILDER',
  status: 'ACTIVE',
}

interface Case {
  url: string
  /** A module that needs this only to fill a picker. */
  picker: ModuleKey
  body: unknown
  expected: unknown
  /** Reads of the same data that stay refused. */
  refused: string[]
}

const idName = { id: 'p1', name: 'Site' }
const who = { id: 'u1', firstName: 'Sam', lastName: 'Lee' }

/** One entry per exception. A new lookup without one fails below. */
const CASES: Record<string, Case> = {
  projects: {
    url: '/projects',
    picker: 'tasks',
    body: { data: [PROJECT], pagination: { total: 1 } },
    expected: { data: [idName], pagination: { total: 1 } },
    refused: ['/projects/p1', '/projects/p1/aggregates'],
  },
  'project options': {
    url: '/projects/options',
    picker: 'docs',
    body: { data: [{ ...idName, accountId: 'a1' }] },
    expected: { data: [idName] },
    refused: ['/projects/p1'],
  },
  'project members': {
    url: '/projects/p1/members',
    picker: 'tasks',
    body: {
      data: [
        { id: 'm1', userId: 'u1', role: 'LEAD_BUILDER', user: PERSON },
        { id: 'm2', userId: 'c1', role: 'CLIENT', user: PERSON },
      ],
    },
    expected: { data: [{ userId: 'u1', user: who }] },
    refused: ['/projects/p1'],
  },
  deliverables: {
    url: '/projects/p1/deliverables',
    picker: 'tasks',
    body: { data: [{ ...idName, description: 'secret', budget: 1 }] },
    expected: { data: [idName] },
    refused: ['/projects/p1/deliverables/d1', '/projects/p1/deliverables/d1/time-entries'],
  },
  'deliverables, brief': {
    url: '/projects/p1/deliverables/brief',
    picker: 'tasks',
    body: { data: [{ ...idName, status: 'PENDING' }] },
    expected: { data: [idName] },
    refused: ['/projects/p1/deliverables/d1'],
  },
  'account names': {
    url: '/accounts/options',
    picker: 'docs',
    body: { data: [{ id: 'p1', name: 'Site', status: 'ACTIVE' }] },
    expected: { data: [idName] },
    refused: ['/accounts', '/accounts/a1', '/accounts/a1/contacts'],
  },
  employees: {
    url: '/employees',
    picker: 'leave',
    body: {
      data: [{ id: 'e1', userId: 'u1', cnic: '1', address: 'x', salary: 2, user: PERSON }],
    },
    expected: { data: [{ id: 'e1', userId: 'u1', user: who }] },
    refused: ['/employees/u1/documents', '/people-overview'],
  },
  'team directory': {
    url: '/users',
    picker: 'tasks',
    body: {
      data: [PERSON, { ...PERSON, id: 'c', role: 'CLIENT' }, { ...PERSON, status: 'INACTIVE' }],
    },
    expected: { data: [{ ...who, status: 'ACTIVE' }] },
    refused: ['/users/u1/client-projects'],
  },
  teams: {
    url: '/teams',
    picker: 'tasks',
    body: { data: [{ ...idName, members: [PERSON] }] },
    expected: { data: [idName] },
    refused: [],
  },
  'teams they lead': {
    url: '/team-lead-dashboard/my-teams',
    picker: 'tasks',
    body: { data: [{ ...idName, members: [PERSON] }] },
    expected: { data: [idName] },
    refused: ['/team-lead-dashboard/tasks', '/team-lead-dashboard/projects'],
  },
  shifts: {
    url: '/shifts',
    picker: 'tasks',
    body: { data: [{ ...idName, startTime: '09:00' }] },
    expected: { data: [idName] },
    refused: ['/shifts/admin'],
  },
  holidays: {
    url: '/attendance/holidays',
    picker: 'calendar',
    body: { data: [{ id: 'h1', name: 'New Year', date: '2027-01-01', assignees: [PERSON] }] },
    expected: { data: [{ id: 'h1', name: 'New Year', date: '2027-01-01' }] },
    refused: ['/attendance/team', '/attendance/me'],
  },
  'account project list': {
    url: '/accounts/a1/projects',
    picker: 'accounts',
    body: { data: [PROJECT] },
    expected: { data: [idName] },
    refused: ['/projects/p1'],
  },
  'account opportunity list': {
    url: '/accounts/a1/opportunities',
    picker: 'accounts',
    body: { data: [{ id: 'o1', title: 'Lead', budget: 9 }] },
    expected: { data: [{ id: 'o1', title: 'Lead' }] },
    refused: ['/opportunities', '/opportunities/o1'],
  },
}

it('covers every exception', () => {
  expect(Object.keys(CASES).sort()).toEqual(LOOKUPS.map((l) => l.name).sort())
})

describe.each(Object.entries(CASES))('%s', (name, c) => {
  const access = only(c.picker)

  it('answers a picker with ids and names alone', () => {
    const grant = grantFor(access, 'GET', `/api/v1${c.url}`)
    expect(grant?.lookup?.name).toBe(name)
    expect(grant?.lookup?.trim(c.body as never, access)).toEqual(c.expected)
  })

  it('refuses writes and the details behind it', () => {
    const reads = c.refused.filter((url) => {
      const grant = grantFor(access, 'GET', `/api/v1${url}`)
      return grant && !grant.lookup
    })
    expect(reads).toEqual([])
  })

  it('gives the owning module the whole answer', () => {
    const owner = LOOKUPS.find((l) => l.name === name)!.fullWith[0]
    if (!owner) return
    const grant = grantFor({ ...access, [owner]: 'VIEW' }, 'GET', `/api/v1${c.url}`)
    expect(grant).not.toBeNull()
    expect(grant?.lookup).toBeUndefined()
  })
})

it('runs a route as its own module even when another adds the detail', () => {
  const access: ModuleAccess = { accounts: 'VIEW', projects: 'VIEW' }
  expect(grantFor(access, 'GET', '/api/v1/accounts/a1/opportunities')?.role).toBe('BD')
})

describe('a role with only Accounts', () => {
  it('cannot list projects at all', () => {
    for (const url of ['/projects', '/projects/options', '/projects/p1', '/deliverables']) {
      expect(grantFor(only('accounts'), 'GET', `/api/v1${url}`)).toBeNull()
    }
  })
})
