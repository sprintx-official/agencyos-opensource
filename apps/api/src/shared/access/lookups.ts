import type { ModuleAccess, ModuleKey } from '@agencyos/types'

/*
 * Every read a custom role may make of a list that belongs to a module it was not given, so that a
 * picker can be filled. Without a module in `fullWith` the answer is cut down to ids and names of
 * the records the acting role may already pick. docs/access-map.md lists each one.
 */

type Row = Record<string, unknown>
type Body = Row & { data?: unknown }

export interface Lookup {
  name: string
  path: string
  /** Modules that may call it at all; `staff` is every custom role. */
  open: readonly ModuleKey[] | 'staff'
  /** Modules that own the data and get the whole answer. */
  fullWith: readonly ModuleKey[]
  /**
   * Query parameters a trimmed caller keeps, where another filter would reveal what was trimmed.
   * Unset keeps them all.
   */
  query?: readonly string[]
  trim: (body: Body, access: ModuleAccess) => unknown
}

const pick = (row: unknown, keys: readonly string[]): Row =>
  Object.fromEntries(keys.filter((key) => key in (row as Row)).map((k) => [k, (row as Row)[k]]))

const rows = (value: unknown, map: (row: Row) => unknown) =>
  Array.isArray(value) ? value.map((row) => map(row as Row)) : []

/** `{ data: [...] }` with each row cut to `keys`, keeping the paging counts. */
const list =
  (...keys: string[]) =>
  (body: Body) => ({
    ...pick(body, ['pagination']),
    data: rows(body.data, (row) => pick(row, keys)),
  })

const person = (row: unknown) => pick(row, ['id', 'firstName', 'lastName'])

/** Picker rows keyed by user: who they are, and nothing from their records. */
const people =
  (...keys: string[]) =>
  (body: Body) => ({
    data: rows(body.data, (row) => ({ ...pick(row, keys), user: person(row.user) })),
  })

const PROJECT_PICKERS: ModuleKey[] = [
  'projects',
  'tasks',
  'blockers',
  'files',
  'docs',
  'meetings',
  'calendar',
  'portfolio',
  'importChat',
]
const ACCOUNT_PICKERS: ModuleKey[] = [
  'accounts',
  'opportunities',
  'salesChannels',
  'portfolio',
  'importChat',
  'projects',
  'tasks',
  'blockers',
  'files',
  'docs',
  'meetings',
  'calendar',
]

export const LOOKUPS: readonly Lookup[] = [
  {
    name: 'projects',
    path: '/projects',
    open: PROJECT_PICKERS,
    fullWith: ['projects'],
    query: ['search', 'page', 'limit'],
    trim: list('id', 'name'),
  },
  {
    name: 'project options',
    query: [],
    path: '/projects/options',
    open: PROJECT_PICKERS,
    fullWith: ['projects'],
    trim: list('id', 'name'),
  },
  {
    name: 'project members',
    query: [],
    path: '/projects/:/members',
    open: PROJECT_PICKERS,
    fullWith: ['projects'],
    // Client logins cannot be picked, so they are left out.
    trim: (body) =>
      people('userId')({ data: rows(body.data, (row) => row).filter(isStaffMember) as Row[] }),
  },
  {
    name: 'deliverables',
    path: '/projects/:/deliverables',
    open: PROJECT_PICKERS,
    fullWith: ['projects'],
    query: ['page', 'limit'],
    trim: list('id', 'name'),
  },
  {
    name: 'deliverables, brief',
    path: '/projects/:/deliverables/brief',
    open: PROJECT_PICKERS,
    fullWith: ['projects'],
    query: ['page', 'limit'],
    trim: list('id', 'name'),
  },
  {
    name: 'account names',
    query: [],
    path: '/accounts/options',
    open: ACCOUNT_PICKERS,
    fullWith: ['accounts'],
    trim: list('id', 'name'),
  },
  {
    name: 'employees',
    query: [],
    path: '/employees',
    open: ['employees', 'leave'],
    fullWith: ['employees'],
    trim: people('id', 'userId'),
  },
  {
    name: 'team directory',
    query: [],
    path: '/users',
    open: 'staff',
    fullWith: ['employees', 'teamAttendance'],
    // Only active staff can be picked. `status` is what the pickers filter on.
    trim: (body) => ({
      data: rows(body.data, (row) => row)
        .filter((row) => (row as Row).status === 'ACTIVE' && (row as Row).role !== 'CLIENT')
        .map((row) => ({ ...person(row), status: 'ACTIVE' })),
    }),
  },
  {
    name: 'teams',
    query: [],
    path: '/teams',
    open: 'staff',
    fullWith: [],
    trim: list('id', 'name'),
  },
  {
    name: 'teams they lead',
    query: [],
    path: '/team-lead-dashboard/my-teams',
    open: 'staff',
    fullWith: ['dashboard'],
    trim: list('id', 'name'),
  },
  {
    name: 'shifts',
    path: '/shifts',
    open: 'staff',
    // Employee pages show shift times.
    fullWith: ['teamAttendance', 'employees'],
    trim: list('id', 'name'),
  },
  {
    name: 'holidays',
    path: '/attendance/holidays',
    open: ['attendance', 'teamAttendance', 'leave', 'calendar'],
    fullWith: ['attendance', 'teamAttendance', 'leave'],
    trim: list('id', 'name', 'date'),
  },
  {
    name: 'account project list',
    path: '/accounts/:/projects',
    open: ['accounts'],
    fullWith: ['projects'],
    trim: list('id', 'name'),
  },
  {
    name: 'account opportunity list',
    path: '/accounts/:/opportunities',
    open: ['accounts'],
    fullWith: ['opportunities'],
    trim: list('id', 'title'),
  },
]

function isStaffMember(row: unknown) {
  return (row as Row).role !== 'CLIENT'
}
