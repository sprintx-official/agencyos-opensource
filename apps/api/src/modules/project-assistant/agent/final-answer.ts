import { logger } from '../../../shared/lib/logger'
import {
  hasRepositoryEvidence,
  REPOSITORY_EVIDENCE_MISSING_MESSAGE,
  sanitizeRepositoryAnswer,
} from '../../github/repository-output-policy'
import type { PreparedRepositoryContext } from '../../github/github-context.service'
import type { RepositoryContextPlan } from '../../github/repository-context-plan'

export async function prepareFinalAnswer(input: {
  finalText: string
  repositories: PreparedRepositoryContext[]
  repositoryPlan?: RepositoryContextPlan
}): Promise<string> {
  const safeText = input.repositoryPlan
    ? sanitizeRepositoryAnswer(input.finalText, input.repositoryPlan)
    : input.finalText
  if (
    input.repositoryPlan?.mode === 'source' &&
    !(await hasRepositoryEvidence(safeText, input.repositories))
  ) {
    logger.warn(
      {
        event: 'repository_evidence_rejected',
        reason: 'missing_citations',
        repositoryMappingIds: input.repositories.map((repository) => repository.mappingId),
        repositoryShas: input.repositories.map((repository) => repository.commitSha),
      },
      'repository answer rejected because evidence citations were missing',
    )
    return REPOSITORY_EVIDENCE_MISSING_MESSAGE
  }
  return safeText
}
