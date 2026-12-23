import { useEffect, useState } from 'react'
import {
  MCP_BLOCKED_ROLES,
  MCP_HR_WORKSPACE_ROLES,
  MCP_PROJECT_WORKSPACE_ROLES,
  hasRole,
} from '@agencyos/types'
import { useNavigate, useSearchParams } from 'react-router'
import { Button } from '@/shared/components/ui/button'
import { useAuthStore } from '@/shared/lib/auth'
import { loadConsentDetails, postConsentDecision, type ConsentDetails } from './api'

const SCOPE_DESCRIPTIONS: Record<string, string> = {
  'bd:read':
    'Read-only access to your BD data: accounts, contacts, projects, deliverables, conversations, messages, meetings, transcripts, files, briefs, and docs.',
}

const WORKSPACE_SCOPE_DESCRIPTIONS: Record<string, string> = {
  'bd:read':
    "Your projects' internal chat, your tasks, and the docs you can open, plus editing docs you can edit.",
}

const HR_SCOPE_DESCRIPTIONS: Record<string, string> = {
  'bd:read':
    'Read-only access to attendance, leave requests and balances, hours, bench requests, and employee profiles. No ID numbers, addresses, contacts or pay.',
}

export function OAuthConsent() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const blocked = hasRole(user?.role, MCP_BLOCKED_ROLES)
  const workspace = hasRole(user?.role, MCP_PROJECT_WORKSPACE_ROLES)
  const hrWorkspace = hasRole(user?.role, MCP_HR_WORKSPACE_ROLES)
  const scopeDescriptions = hrWorkspace
    ? HR_SCOPE_DESCRIPTIONS
    : workspace
      ? WORKSPACE_SCOPE_DESCRIPTIONS
      : SCOPE_DESCRIPTIONS
  const accessTarget = hrWorkspace
    ? 'your AgencyOS people data'
    : workspace
      ? 'your AgencyOS projects'
      : 'your AgencyOS BD data'

  const ar = params.get('ar') ?? ''

  const [details, setDetails] = useState<ConsentDetails | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  // Bounce to login if not authenticated, preserving the consent URL.
  useEffect(() => {
    if (!user) {
      const next = encodeURIComponent(window.location.pathname + window.location.search)
      navigate(`/login?next=${next}`, { replace: true })
    }
  }, [user, navigate])

  useEffect(() => {
    if (!ar) {
      setError('Missing authorization request token in URL.')
      setLoading(false)
      return
    }
    if (!user) return // wait for redirect-to-login
    loadConsentDetails(ar)
      .then((d) => setDetails(d))
      .catch((e: unknown) => {
        const msg = e instanceof Error ? e.message : 'Failed to load authorization request'
        setError(msg)
      })
      .finally(() => setLoading(false))
  }, [ar, user])

  async function decide(approve: boolean) {
    if (!ar) return
    setSubmitting(true)
    try {
      const { redirectTo } = await postConsentDecision({ ar, approve })
      window.location.href = redirectTo
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Decision failed'
      setError(msg)
      setSubmitting(false)
    }
  }

  if (!user) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin h-8 w-8 border-2 border-accent border-t-transparent rounded-full" />
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 bg-bg">
      <div className="w-full max-w-md rounded-xl border border-border bg-white shadow-sm p-6">
        <h1
          className="text-2xl text-ink mb-2"
          style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
        >
          Authorize MCP client
        </h1>

        {loading ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : error ? (
          <div>
            <p className="text-sm text-destructive">{error}</p>
            <p className="mt-3 text-xs text-muted-foreground">
              Try again from your MCP client. If the problem persists, the authorization request may
              have expired (10 min limit).
            </p>
          </div>
        ) : details && blocked ? (
          <>
            <p className="text-sm text-muted-foreground mb-5">
              AgencyOS MCP isn&apos;t available for your role, so{' '}
              <span className="font-medium text-ink">{details.clientName}</span> can&apos;t connect.
            </p>
            <div className="flex justify-end">
              <Button variant="ghost" onClick={() => decide(false)} disabled={submitting}>
                Deny
              </Button>
            </div>
          </>
        ) : details ? (
          <>
            <p className="text-sm text-muted-foreground mb-2">
              <span className="font-medium text-ink">{details.clientName}</span> is requesting
              access to {accessTarget}.
            </p>
            <p className="text-xs text-muted-foreground mb-5">
              Authorizing as <span className="font-medium text-ink">{user.email}</span>
            </p>

            <div className="space-y-2 mb-6">
              <div className="text-xs uppercase tracking-wide text-muted-foreground">
                Permissions
              </div>
              <ul className="space-y-2">
                {details.scopes.map((s) => (
                  <li
                    key={s}
                    className="rounded-md border border-border bg-muted px-3 py-2 text-sm text-ink"
                  >
                    <code className="text-xs text-muted-foreground mr-2">{s}</code>
                    {scopeDescriptions[s] ?? 'Unknown scope'}
                  </li>
                ))}
              </ul>
            </div>

            <p className="text-xs text-muted-foreground mb-4">
              You can revoke this access any time from Settings → Connectors in your MCP client, or
              by removing the OAuth client from AgencyOS.
            </p>

            <div className="flex gap-2 justify-end">
              <Button variant="ghost" onClick={() => decide(false)} disabled={submitting}>
                Deny
              </Button>
              <Button onClick={() => decide(true)} disabled={submitting}>
                {submitting ? 'Authorizing…' : 'Allow'}
              </Button>
            </div>
          </>
        ) : null}
      </div>
    </div>
  )
}
