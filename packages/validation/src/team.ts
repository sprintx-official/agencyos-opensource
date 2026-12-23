import { z } from 'zod'

export const createTeamSchema = z.object({
  name: z.string().trim().min(1, 'Team name is required'),
  teamLeadId: z.string().uuid('Invalid team lead'),
  memberIds: z.array(z.string().uuid('Invalid member')).default([]),
})

export const updateTeamSchema = createTeamSchema.partial()
