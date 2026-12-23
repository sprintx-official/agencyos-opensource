import { z } from 'zod'

export const createShareSchema = z.object({
  grantedToId: z.string().uuid('Invalid user ID'),
  subjectUserIds: z.array(z.string().uuid('Invalid user ID')).min(1, 'At least one user required'),
})
