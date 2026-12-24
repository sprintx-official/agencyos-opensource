import { z } from 'zod'
import { MODULE_KEYS, type ModuleKey } from '@agencyos/types'

export const ACCESS_ROLE_NAME_MAX = 50

export const accessRoleSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(ACCESS_ROLE_NAME_MAX, `Name must be ${ACCESS_ROLE_NAME_MAX} characters or fewer`),
  modules: z
    .partialRecord(z.enum(MODULE_KEYS as [ModuleKey, ...ModuleKey[]]), z.enum(['VIEW', 'MANAGE']))
    .refine((modules) => Object.keys(modules).length > 0, 'Choose at least one module'),
})

/** Where the people holding a deleted role go. Ownership is never handed out this way. */
export const deleteAccessRoleSchema = z.object({
  moveTo: z
    .union([z.enum(['BD', 'BD_MANAGER', 'BD_INTERN', 'BUILDER', 'TEAM_LEAD', 'HR']), z.uuid()])
    .optional(),
})

export const assignAccessRoleSchema = z.object({ accessRoleId: z.uuid() })

export type AccessRoleInput = z.infer<typeof accessRoleSchema>
export type DeleteAccessRoleInput = z.infer<typeof deleteAccessRoleSchema>
