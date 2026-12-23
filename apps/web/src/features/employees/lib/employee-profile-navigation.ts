import type { Location, NavigateFunction } from 'react-router'

export function openEmployeeProfile(
  navigate: NavigateFunction,
  location: Location,
  employeeId: string,
) {
  navigate(`/employees/${employeeId}`, { state: { backgroundLocation: location } })
}
