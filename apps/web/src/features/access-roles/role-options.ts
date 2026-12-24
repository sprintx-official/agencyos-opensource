import type { AccessRole } from '@agencyos/types'

const PREFIX = 'custom:'

export const customRoleValue = (id: string) => `${PREFIX}${id}`

/** The custom role id behind a role picker value, if it is one. */
export const customRoleId = (value: string) =>
  value.startsWith(PREFIX) ? value.slice(PREFIX.length) : null

export const customRoleOptions = (roles: AccessRole[] | undefined) =>
  (roles ?? []).map((role) => ({ value: customRoleValue(role.id), label: role.name }))
