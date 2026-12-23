import { Modal } from '@/shared/components/modal'
import { useEffect, useState } from 'react'
import {
  useAccountProjects,
  useInviteAccountOptions,
  useInviteUser,
  type NamedOption,
} from '../hooks/use-team'

interface Props {
  email: string
  onClose: () => void
  onSuccess: () => void
}

export function InviteClientModal({ email, onClose, onSuccess }: Props) {
  const [accountId, setAccountId] = useState<string | null>(null)
  const [accountName, setAccountName] = useState<string>('')
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [projectIds, setProjectIds] = useState<string[]>([])

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 250)
    return () => clearTimeout(t)
  }, [search])

  const accountsQuery = useInviteAccountOptions(debouncedSearch, !accountId)
  const projectsQuery = useAccountProjects(accountId)
  const invite = useInviteUser('Client invite sent', onSuccess)

  const canSubmit = !!accountId && projectIds.length > 0 && !invite.isPending

  function selectAccount(a: NamedOption) {
    setAccountId(a.id)
    setAccountName(a.name)
    setProjectIds([])
  }

  function clearAccount() {
    setAccountId(null)
    setAccountName('')
    setProjectIds([])
    setSearch('')
  }

  return (
    <Modal
      open
      onClose={onClose}
      unstyled
      ariaLabel="Invite client"
      className="fixed inset-0 z-50 bg-black/30 flex items-center justify-center p-4"
    >
      <div className="bg-surface border border-border rounded-lg w-full max-w-md p-6 space-y-4">
        <h2
          className="text-lg text-ink"
          style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
        >
          Invite client — {email}
        </h2>

        <div>
          <label className="block text-xs uppercase text-muted mb-1.5 tracking-wider">
            Account
          </label>
          {accountId ? (
            <div className="flex items-center justify-between gap-2 px-3 py-2 border border-border rounded-md text-sm bg-surface">
              <span className="text-ink truncate">{accountName}</span>
              <button
                type="button"
                className="text-xs text-muted hover:text-ink underline shrink-0"
                onClick={clearAccount}
              >
                Change
              </button>
            </div>
          ) : (
            <>
              <input
                autoFocus
                type="text"
                placeholder="Search accounts…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full px-3 py-2 border border-border rounded-md text-sm bg-surface text-ink outline-none focus:ring-2 focus:ring-ink/20 focus:border-ink/40 transition-all"
              />
              <div className="mt-1.5 border border-border rounded-md max-h-56 overflow-auto">
                {accountsQuery.isLoading && (
                  <div className="p-3 text-sm text-muted">Searching…</div>
                )}
                {!accountsQuery.isLoading && (accountsQuery.data?.length ?? 0) === 0 && (
                  <div className="p-3 text-sm text-muted">
                    {debouncedSearch ? 'No accounts match.' : 'Type to search accounts.'}
                  </div>
                )}
                {accountsQuery.data?.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    className="w-full text-left px-3 py-2 text-sm text-ink hover:bg-warm transition-colors"
                    onClick={() => selectAccount(a)}
                  >
                    {a.name}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        <div>
          <label className="block text-xs uppercase text-muted mb-1.5 tracking-wider">
            Projects to share
          </label>
          <div className="border border-border rounded-md max-h-48 overflow-auto">
            {!accountId && <div className="p-3 text-sm text-muted">Select an account first.</div>}
            {accountId && projectsQuery.isLoading && (
              <div className="p-3 text-sm text-muted">Loading…</div>
            )}
            {accountId && !projectsQuery.isLoading && projectsQuery.data?.length === 0 && (
              <div className="p-3 text-sm text-muted">No projects on this account yet.</div>
            )}
            {projectsQuery.data?.map((p) => {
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
            })}
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            className="px-4 py-2 text-sm border border-border rounded-md text-ink hover:bg-warm transition-colors"
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            className="px-4 py-2 text-sm bg-accent text-surface rounded-md disabled:opacity-50 hover:bg-accent/90 transition-colors"
            disabled={!canSubmit}
            onClick={() => invite.mutate({ email, role: 'CLIENT', accountId, projectIds })}
          >
            {invite.isPending ? 'Sending…' : 'Send invite'}
          </button>
        </div>
      </div>
    </Modal>
  )
}
