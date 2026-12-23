import { requireRole } from '../middleware/roles'

// The one place that decides who may change company rules.
export const requirePolicyAdmin = requireRole('OWNER', 'HR')
