import { z } from 'zod'

const baseInvite = z.object({
  email: z.string().email('Invalid email address'),
  firstName: z.string().optional(),
  lastName: z.string().optional(),
})

const teamInvite = baseInvite.extend({
  role: z.enum(['OWNER', 'BD', 'BD_MANAGER', 'BD_INTERN', 'BUILDER', 'TEAM_LEAD', 'HR']),
  /** A custom role; the stored role is then the base one. */
  accessRoleId: z.uuid().optional(),
})

const clientInvite = baseInvite.extend({
  role: z.literal('CLIENT'),
  accountId: z.string().uuid(),
  projectIds: z.array(z.string().uuid()).min(1),
})

export const inviteUserSchema = z.discriminatedUnion('role', [teamInvite, clientInvite])

export const updateClientProjectsSchema = z.object({
  projectIds: z.array(z.string().uuid()).min(1),
})

export const updateUserSchema = z.object({
  email: z.string().email('Invalid email address').optional(),
  firstName: z.string().min(1).optional(),
  lastName: z.string().min(1).optional(),
  phone: z.string().optional(),
})

const userRoleEnum = z.enum([
  'OWNER',
  'BD',
  'BD_MANAGER',
  'BD_INTERN',
  'BUILDER',
  'TEAM_LEAD',
  'HR',
])
const userStatusEnum = z.enum(['ACTIVE', 'INACTIVE'])
const listUserRoleEnum = z.enum([
  'OWNER',
  'BD',
  'BD_MANAGER',
  'BD_INTERN',
  'BUILDER',
  'TEAM_LEAD',
  'HR',
])

export const updateUserStatusSchema = z.object({
  status: userStatusEnum,
})

export const updateUserRoleSchema = z.object({
  role: userRoleEnum,
})

export const listUsersQuerySchema = z.object({
  role: z.union([listUserRoleEnum, z.array(listUserRoleEnum)]).optional(),
  status: userStatusEnum.optional(),
})

export const updateUserDesignationSchema = z.object({
  designation: z.string().trim().max(100, 'Designation must be 100 characters or fewer').nullable(),
})

export const setPasswordSchema = z.object({
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password must be at most 128 characters'),
})

export const toggleHideFinanceSchema = z.object({
  password: z.string().min(1, 'Password is required'),
  hideFinance: z.boolean(),
})
