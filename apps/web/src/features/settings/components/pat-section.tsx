import { useState } from 'react'
import { Plus } from 'lucide-react'
import { MCP_HR_WORKSPACE_ROLES, MCP_PROJECT_WORKSPACE_ROLES, hasRole } from '@agencyos/types'
import { Button } from '@/shared/components/ui/button'
import { useAuthStore } from '@/shared/lib/auth'
import { usePats } from '../hooks/use-pats'
import { PatList } from './pat-list'
import { PatCreateDialog } from './pat-create-dialog'

export function PatSection() {
  const [createOpen, setCreateOpen] = useState(false)
  const { data: tokens, isLoading, error } = usePats()
  const isProjectWorkspace = useAuthStore((s) => hasRole(s.user?.role, MCP_PROJECT_WORKSPACE_ROLES))
  const isHrWorkspace = useAuthStore((s) => hasRole(s.user?.role, MCP_HR_WORKSPACE_ROLES))

  return (
    <section className="rounded-lg border border-border bg-card p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-medium text-ink">Personal Access Tokens</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {isHrWorkspace
              ? 'Connect ChatGPT, Codex, Claude Code, or any MCP client to attendance, leave and people data. Tokens are read-only.'
              : isProjectWorkspace
                ? "Connect ChatGPT, Codex, Claude Code, or any MCP client to your projects' internal chat, tasks and docs."
                : 'Connect ChatGPT, Codex, Claude Code, or any MCP client to your BD data. Tokens are read-only and scoped to your account access.'}
          </p>
        </div>
        <Button size="sm" onClick={() => setCreateOpen(true)}>
          <Plus className="mr-1 h-4 w-4" /> New token
        </Button>
      </div>

      <div className="mt-4">
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : error ? (
          <p className="text-sm text-destructive">Failed to load tokens.</p>
        ) : (
          <PatList tokens={tokens ?? []} />
        )}
      </div>

      <PatCreateDialog open={createOpen} onClose={() => setCreateOpen(false)} />
    </section>
  )
}
