import type { GitHubRepositoryOption } from '@agencyos/types'
import { GitBranch } from 'lucide-react'
import {
  canConfigureProjectRepositories,
  shouldShowProjectRepositories,
} from './project-repository-permissions'
import { ProjectRepositoryRow } from './project-repository-row'
import { RepositoryPickerPopover } from './repository-picker-popover'
import { useProjectRepositories, useProjectRepositoryMutations } from './use-project-repositories'

export function ProjectRepositoriesCard({
  projectId,
  userRole,
}: {
  projectId: string
  userRole: string | undefined
}) {
  const visible = shouldShowProjectRepositories(userRole)
  const canConfigure = canConfigureProjectRepositories(userRole)
  const repositories = useProjectRepositories(projectId, visible)
  const mutations = useProjectRepositoryMutations(projectId)
  if (!visible) return null
  if (repositories.data === null) return null

  const addRepositories = async (items: GitHubRepositoryOption[]) => {
    try {
      for (const item of items) {
        await mutations.create.mutateAsync({
          installationId: item.installationId,
          repositoryId: item.repositoryId,
          configuredBranch: item.defaultBranch,
        })
      }
    } catch {
      return
    }
  }

  return (
    <section className="rounded-xl border border-border bg-white">
      <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
        <div className="flex items-start gap-3">
          <GitBranch className="mt-0.5 h-5 w-5 text-ink" />
          <div>
            <h3 className="font-medium text-ink">GitHub repositories</h3>
            <p className="mt-0.5 text-xs text-muted">
              Shared project context for Ghazi. Source is not directly visible here.
            </p>
          </div>
        </div>
        {canConfigure && (
          <RepositoryPickerPopover
            mappedIds={new Set((repositories.data ?? []).map((item) => item.repositoryId))}
            pending={mutations.create.isPending}
            onAdd={(items) => void addRepositories(items)}
          />
        )}
      </div>
      {repositories.isLoading ? (
        <div className="h-24 animate-pulse bg-warm" />
      ) : repositories.data?.length ? (
        <div className="divide-y divide-border">
          {repositories.data.map((repository) => (
            <ProjectRepositoryRow
              key={repository.id}
              repository={repository}
              canConfigure={canConfigure}
              branchPending={mutations.updateBranch.isPending}
              onBranchChange={(configuredBranch) =>
                mutations.updateBranch.mutate({ mappingId: repository.id, configuredBranch })
              }
              onTest={() => mutations.test.mutate(repository.id)}
              onRemove={() => mutations.remove.mutate(repository.id)}
            />
          ))}
        </div>
      ) : (
        <p className="px-5 py-8 text-center text-sm text-muted">
          No repositories connected to this project.
        </p>
      )}
    </section>
  )
}
