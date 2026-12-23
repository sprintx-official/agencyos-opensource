import { Modal } from '@/shared/components/modal'
import { useState, useEffect } from 'react'
import type { User } from '@agencyos/types'
import { useAccountProjects, useClientProjectIds, useSaveClientProjects } from '../hooks/use-team'

interface Props {
  user: User
  onClose: () => void
}

export function ManageClientProjectsModal({ user, onClose }: Props) {
  const [projectIds, setProjectIds] = useState<string[]>([])
  const accountId = user.role === 'CLIENT' ? user.accountId : null

  const projectsQuery = useAccountProjects(accountId)
  const currentQuery = useClientProjectIds(user.id)

  useEffect(() => {
    if (currentQuery.data) setProjectIds(currentQuery.data)
  }, [currentQuery.data])

  const save = useSaveClientProjects(user.id, onClose)

  const canSubmit = projectIds.length > 0 && !save.isPending

  if (!accountId) {
    return (
      <Modal
        open
        onClose={onClose}
        unstyled
        ariaLabel="Manage client projects"
        className="fixed inset-0 z-50 bg-black/30 flex items-center justify-center p-4"
      >
        <div className="bg-surface border border-border rounded-lg w-full max-w-md p-6 space-y-4">
          <h2
            className="text-lg text-ink"
            style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
          >
            No account linked
          </h2>
          <p className="text-sm text-muted">This client user has no linked account.</p>
          <div className="flex justify-end">
            <button className="px-4 py-2 text-sm border border-border rounded-md" onClick={onClose}>
              Close
            </button>
          </div>
        </div>
      </Modal>
    )
  }

  return (
    <Modal
      open
      onClose={onClose}
      unstyled
      ariaLabel="Manage client projects"
      className="fixed inset-0 z-50 bg-black/30 flex items-center justify-center p-4"
    >
      <div className="bg-surface border border-border rounded-lg w-full max-w-md p-6 space-y-4">
        <h2
          className="text-lg text-ink"
          style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
        >
          Shared projects — {user.clientAccount?.name ?? 'Client'}
        </h2>

        <div className="border border-border rounded-md max-h-64 overflow-auto">
          {projectsQuery.isLoading || currentQuery.isLoading ? (
            <div className="p-3 text-sm text-muted">Loading…</div>
          ) : projectsQuery.data && projectsQuery.data.length > 0 ? (
            projectsQuery.data.map((p) => {
              const checked = projectIds.includes(p.id)
              return (
                <label
                  key={p.id}
                  className="flex items-center gap-2 px-3 py-2 cursor-pointer hover:bg-warm"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) =>
                      setProjectIds((cur) =>
                        e.target.checked ? [...cur, p.id] : cur.filter((id) => id !== p.id),
                      )
                    }
                  />
                  <span className="text-sm text-ink">{p.name}</span>
                </label>
              )
            })
          ) : (
            <div className="p-3 text-sm text-muted">No projects on this account.</div>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button className="px-4 py-2 text-sm border border-border rounded-md" onClick={onClose}>
            Cancel
          </button>
          <button
            className="px-4 py-2 text-sm bg-accent text-surface rounded-md disabled:opacity-50"
            disabled={!canSubmit}
            onClick={() => save.mutate(projectIds)}
          >
            {save.isPending ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>
    </Modal>
  )
}
