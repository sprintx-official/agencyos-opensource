import type { ProjectRepositoryView } from '@agencyos/types'
import { prisma } from '../../shared/lib/prisma'
import { logActivity } from '../../shared/lib/activity'
import {
  createInstallationToken,
  githubRequest,
  listAllUserInstallationRepositories,
  type GitHubRepository,
} from './github-api.client'
import { getUsableGitHubUserToken, syncUserInstallations } from './github-installations.service'

export type GitHubRepositoryErrorCode =
  | 'NOT_FOUND'
  | 'DUPLICATE_REPOSITORY'
  | 'BRANCH_NOT_FOUND'
  | 'GITHUB_NOT_CONNECTED'
  | 'GITHUB_ACCESS_LOST'
  | 'GITHUB_UNAVAILABLE'

export class GitHubRepositoryError extends Error {
  constructor(
    readonly code: GitHubRepositoryErrorCode,
    readonly status: number,
  ) {
    super(code)
  }
}

export interface AvailableRepositoriesInput {
  userId: string
  query?: string
  cursor?: string
  limit: number
}

export async function searchAvailableRepositories(input: AvailableRepositoriesInput) {
  try {
    const token = await getUsableGitHubUserToken(input.userId)
    const installations = await syncUserInstallations(input.userId)
    const repositories: Array<{
      installationId: string
      repositoryId: string
      fullName: string
      visibility: 'public' | 'private' | 'internal'
      defaultBranch: string
    }> = []
    for (const installation of installations) {
      const installationRepositories = await listAllUserInstallationRepositories(
        token,
        installation.githubInstallationId,
      )
      for (const repository of installationRepositories) {
        repositories.push(repositoryOption(installation.githubInstallationId, repository))
      }
    }
    repositories.sort((left, right) =>
      left.fullName.localeCompare(right.fullName, undefined, { sensitivity: 'base' }),
    )
    const query = input.query?.toLowerCase()
    const filtered = query
      ? repositories.filter((repository) => repository.fullName.toLowerCase().includes(query))
      : repositories
    const offset = decodeCursor(input.cursor)
    const page = filtered.slice(offset, offset + input.limit)
    return {
      repositories: page,
      nextCursor:
        offset + input.limit < filtered.length ? encodeCursor(offset + input.limit) : null,
    }
  } catch (error) {
    throw mapGitHubError(error)
  }
}

export async function listAvailableBranches(
  userId: string,
  installationId: string,
  repositoryId: string,
  query?: string,
): Promise<string[]> {
  const { token, repository } = await accessibleRepository(userId, installationId, repositoryId)
  const branches = await githubRequest<Array<{ name: string }>>(
    `/repos/${repository.full_name}/branches?per_page=100`,
    { token },
  )
  const normalized = query?.toLowerCase()
  return branches
    .map((branch) => branch.name)
    .filter((branch) => !normalized || branch.toLowerCase().includes(normalized))
}

export async function listProjectRepositories(projectId: string): Promise<ProjectRepositoryView[]> {
  const mappings = await prisma.projectRepository.findMany({
    where: { projectId },
    include: {
      linkedBy: { select: { id: true, firstName: true, lastName: true } },
    },
    orderBy: { createdAt: 'asc' },
  })
  return mappings.map(projectRepositoryView)
}

export async function createProjectRepository(input: {
  projectId: string
  userId: string
  installationId: string
  repositoryId: string
  configuredBranch: string
}): Promise<ProjectRepositoryView> {
  const { token, repository } = await accessibleRepository(
    input.userId,
    input.installationId,
    input.repositoryId,
  )
  await requireBranch(token, repository.full_name, input.configuredBranch)
  try {
    const mapping = await prisma.projectRepository.create({
      data: {
        projectId: input.projectId,
        githubInstallationId: input.installationId,
        githubRepositoryId: String(repository.id),
        owner: repository.owner.login,
        name: repository.name,
        fullName: repository.full_name,
        visibility: repositoryVisibility(repository),
        githubDefaultBranch: repository.default_branch,
        configuredBranch: input.configuredBranch,
        linkedById: input.userId,
      },
      include: {
        linkedBy: { select: { id: true, firstName: true, lastName: true } },
      },
    })
    recordActivity(input.userId, input.projectId, mapping.id, mapping.fullName, 'CREATED')
    return projectRepositoryView(mapping)
  } catch (error) {
    if ((error as { code?: string }).code === 'P2002') {
      throw new GitHubRepositoryError('DUPLICATE_REPOSITORY', 409)
    }
    throw error
  }
}

export async function updateProjectRepositoryBranch(input: {
  projectId: string
  mappingId: string
  userId: string
  configuredBranch: string
}) {
  const mapping = await requireMapping(input.projectId, input.mappingId)
  const token = await installationToken(mapping)
  const sha = await requireBranch(token, mapping.fullName, input.configuredBranch)
  const updated = await prisma.projectRepository.update({
    where: { id: mapping.id },
    data: {
      configuredBranch: input.configuredBranch,
      status: 'ACTIVE',
      lastAccessedAt: new Date(),
      lastCommitSha: sha,
    },
    include: {
      linkedBy: { select: { id: true, firstName: true, lastName: true } },
    },
  })
  recordActivity(input.userId, input.projectId, mapping.id, mapping.fullName, 'UPDATED')
  return projectRepositoryView(updated)
}

export async function removeProjectRepository(
  projectId: string,
  mappingId: string,
  userId: string,
): Promise<void> {
  const mapping = await requireMapping(projectId, mappingId)
  await prisma.projectRepository.delete({ where: { id: mappingId } })
  recordActivity(userId, projectId, mapping.id, mapping.fullName, 'DELETED')
}

export async function testProjectRepository(projectId: string, mappingId: string) {
  const mapping = await requireMapping(projectId, mappingId)
  const token = await installationToken(mapping)
  const sha = await requireBranch(token, mapping.fullName, mapping.configuredBranch)
  const updated = await prisma.projectRepository.update({
    where: { id: mapping.id },
    data: { status: 'ACTIVE', lastAccessedAt: new Date(), lastCommitSha: sha },
    include: {
      linkedBy: { select: { id: true, firstName: true, lastName: true } },
    },
  })
  return projectRepositoryView(updated)
}

export async function listMappedRepositoryBranches(
  projectId: string,
  mappingId: string,
  query?: string,
): Promise<string[]> {
  const mapping = await requireMapping(projectId, mappingId)
  const token = await installationToken(mapping)
  const branches = await githubRequest<Array<{ name: string }>>(
    `/repos/${mapping.fullName}/branches?per_page=100`,
    { token },
  )
  const normalized = query?.toLowerCase()
  return branches
    .map((branch) => branch.name)
    .filter((branch) => !normalized || branch.toLowerCase().includes(normalized))
}

async function accessibleRepository(userId: string, installationId: string, repositoryId: string) {
  try {
    const token = await getUsableGitHubUserToken(userId)
    await syncUserInstallations(userId)
    const repositories = await listAllUserInstallationRepositories(token, installationId)
    const repository = repositories.find((candidate) => String(candidate.id) === repositoryId)
    if (!repository) throw new GitHubRepositoryError('GITHUB_ACCESS_LOST', 403)
    return { token, repository }
  } catch (error) {
    throw mapGitHubError(error)
  }
}

async function requireMapping(projectId: string, mappingId: string) {
  const mapping = await prisma.projectRepository.findFirst({
    where: { id: mappingId, projectId },
  })
  if (!mapping) throw new GitHubRepositoryError('NOT_FOUND', 404)
  if (mapping.status === 'ACCESS_LOST') {
    throw new GitHubRepositoryError('GITHUB_ACCESS_LOST', 403)
  }
  return mapping
}

async function installationToken(mapping: {
  githubInstallationId: string
  githubRepositoryId: string
}) {
  try {
    return (await createInstallationToken(mapping.githubInstallationId, mapping.githubRepositoryId))
      .token
  } catch {
    throw new GitHubRepositoryError('GITHUB_ACCESS_LOST', 403)
  }
}

async function requireBranch(token: string, fullName: string, branch: string): Promise<string> {
  try {
    const result = await githubRequest<{ object: { sha: string } }>(
      `/repos/${fullName}/git/ref/heads/${encodeURIComponent(branch)}`,
      { token },
    )
    return result.object.sha
  } catch (error) {
    if ((error as { status?: number }).status === 404) {
      throw new GitHubRepositoryError('BRANCH_NOT_FOUND', 404)
    }
    throw mapGitHubError(error)
  }
}

function repositoryOption(installationId: string, repository: GitHubRepository) {
  return {
    installationId,
    repositoryId: String(repository.id),
    fullName: repository.full_name,
    visibility: repositoryVisibility(repository),
    defaultBranch: repository.default_branch,
  }
}

function repositoryVisibility(repository: GitHubRepository): 'public' | 'private' | 'internal' {
  return repository.visibility ?? (repository.private ? 'private' : 'public')
}

function projectRepositoryView(mapping: {
  id: string
  projectId: string
  githubRepositoryId: string
  fullName: string
  visibility: string
  githubDefaultBranch: string
  configuredBranch: string
  status: 'ACTIVE' | 'ACCESS_LOST'
  linkedBy: { id: string; firstName: string; lastName: string }
  lastAccessedAt: Date | null
  lastCommitSha: string | null
}): ProjectRepositoryView {
  return {
    id: mapping.id,
    projectId: mapping.projectId,
    repositoryId: mapping.githubRepositoryId,
    fullName: mapping.fullName,
    visibility: mapping.visibility as 'public' | 'private' | 'internal',
    githubDefaultBranch: mapping.githubDefaultBranch,
    configuredBranch: mapping.configuredBranch,
    status: mapping.status,
    linkedBy: mapping.linkedBy,
    lastAccessedAt: mapping.lastAccessedAt?.toISOString() ?? null,
    lastCommitSha: mapping.lastCommitSha,
  }
}

function recordActivity(
  userId: string,
  projectId: string,
  mappingId: string,
  fullName: string,
  action: 'CREATED' | 'UPDATED' | 'DELETED',
) {
  logActivity({
    userId,
    action,
    entityType: 'PROJECT',
    entityId: projectId,
    description: `${action.toLowerCase()} GitHub repository ${fullName}`,
    metadata: { mappingId, fullName },
  })
}

function decodeCursor(cursor?: string): number {
  if (!cursor) return 0
  const value = Number(Buffer.from(cursor, 'base64url').toString('utf8'))
  return Number.isInteger(value) && value >= 0 ? value : 0
}

function encodeCursor(offset: number): string {
  return Buffer.from(String(offset)).toString('base64url')
}

function mapGitHubError(error: unknown): GitHubRepositoryError {
  if (error instanceof GitHubRepositoryError) return error
  if ((error as Error)?.message === 'GITHUB_NOT_CONNECTED') {
    return new GitHubRepositoryError('GITHUB_NOT_CONNECTED', 409)
  }
  return new GitHubRepositoryError('GITHUB_UNAVAILABLE', 502)
}
