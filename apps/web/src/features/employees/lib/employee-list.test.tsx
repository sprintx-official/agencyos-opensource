// @vitest-environment jsdom
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { EmployeeCollection } from '../components/employee-collection'
import type { EmployeeRecord } from '../types'
import { employeeList } from './employee-list'

const person = (
  id: string,
  firstName: string,
  employmentStatus: EmployeeRecord['employmentStatus'],
  extra: Partial<EmployeeRecord> = {},
): EmployeeRecord =>
  ({
    id,
    userId: `user-${id}`,
    employeeCode: `SPX0${id}`,
    department: 'Engineering',
    employmentStatus,
    user: {
      id: `user-${id}`,
      firstName,
      lastName: 'Kerr',
      email: `${firstName.toLowerCase()}@example.com`,
      phone: null,
      designation: 'Developer',
      avatarUrl: null,
      role: 'DEV',
      status: 'ACTIVE',
      shift: null,
    },
    ...extra,
  }) as EmployeeRecord

const staff = [
  person('1', 'Zara', 'ACTIVE'),
  person('2', 'Bilal', 'RESIGNED'),
  person('3', 'Ahsan', 'ON_LEAVE'),
  person('4', 'Mehak', 'TERMINATED'),
  person('5', 'Daniyal', 'ACTIVE'),
]

const names = (list: EmployeeRecord[]) => list.map((employee) => employee.user.firstName)

describe('employeeList', () => {
  it('shows current staff, including those on leave, sorted by name', () => {
    const list = employeeList(staff, { scope: 'current', search: '' })

    expect(names(list.visible)).toEqual(['Ahsan', 'Daniyal', 'Zara'])
    expect(list.counts).toEqual({ current: 3, former: 2, all: 5 })
  })

  it('keeps resigned and terminated people under Former', () => {
    const list = employeeList(staff, { scope: 'former', search: '' })

    expect(names(list.visible)).toEqual(['Bilal', 'Mehak'])
  })

  it('searches inside the chosen group', () => {
    const searched = employeeList(staff, { scope: 'all', search: 'bil' })
    expect(names(searched.visible)).toEqual(['Bilal'])
  })
})

describe('EmployeeCollection cards', () => {
  it('shows each employee as a card with role and status', () => {
    const markup = renderToStaticMarkup(
      <EmployeeCollection
        employees={[staff[2], staff[4]]}
        view="cards"
        onOpen={() => {}}
        onContextMenu={() => {}}
      />,
    )

    expect(markup).not.toContain('<table')
    expect(markup).toContain('Ahsan Kerr')
    expect(markup).toContain('Developer · Engineering')
    expect(markup).toContain('On leave')
  })
})
