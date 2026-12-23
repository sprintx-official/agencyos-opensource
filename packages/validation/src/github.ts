import { z } from 'zod'

const githubIdSchema = z.string().regex(/^[1-9]\d*$/, 'Invalid GitHub ID')
const branchSchema = z.string().trim().min(1, 'Branch is required').max(255)

export const githubRepositoryQuerySchema = z
  .object({
    query: z.string().trim().max(100).optional(),
    cursor: z.string().trim().max(500).optional(),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict()

export const createProjectRepositorySchema = z
  .object({
    installationId: githubIdSchema,
    repositoryId: githubIdSchema,
    configuredBranch: branchSchema,
  })
  .strict()

export const updateProjectRepositorySchema = z
  .object({
    configuredBranch: branchSchema,
  })
  .strict()
