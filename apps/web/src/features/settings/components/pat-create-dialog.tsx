import { MCP_HR_WORKSPACE_ROLES, MCP_PROJECT_WORKSPACE_ROLES, hasRole } from '@agencyos/types'
import { SelectMenu } from '@/shared/components/select-menu'
import { Modal } from '@/shared/components/modal'
import { useState } from 'react'
import { Copy, Check } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/shared/components/ui/button'
import { inputClass, labelClass } from '@/shared/lib/constants'
import { useAuthStore } from '@/shared/lib/auth'
import { useCreatePat } from '../hooks/use-pats'

const EXPIRY_PRESETS = [
  { label: '30 days', days: 30 },
  { label: '90 days', days: 90 },
  { label: '1 year', days: 365 },
  { label: 'Never', days: null as number | null },
] as const

const EXPIRY_OPTIONS = EXPIRY_PRESETS.map((p) => ({
  value: p.days === null ? 'null' : String(p.days),
  label: p.label,
}))

interface Props {
  open: boolean
  onClose: () => void
}

export function PatCreateDialog({ open, onClose }: Props) {
  const [name, setName] = useState('')
  const [expiryDays, setExpiryDays] = useState<number | null>(365)
  const [createdToken, setCreatedToken] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [financeAccess, setFinanceAccess] = useState(false)
  const [computerAddOn, setComputerAddOn] = useState(false)
  const isOwner = useAuthStore((s) => s.user?.role === 'OWNER')
  const isProjectWorkspace = useAuthStore((s) => hasRole(s.user?.role, MCP_PROJECT_WORKSPACE_ROLES))
  const isHrWorkspace = useAuthStore((s) => hasRole(s.user?.role, MCP_HR_WORKSPACE_ROLES))
  const create = useCreatePat()

  function reset() {
    setName('')
    setExpiryDays(365)
    setCreatedToken(null)
    setCopied(false)
    setFinanceAccess(false)
    setComputerAddOn(false)
  }

  function handleClose() {
    onClose()
    setTimeout(reset, 200)
  }

  function handleCreate() {
    const expiresAt =
      expiryDays === null
        ? null
        : new Date(Date.now() + expiryDays * 24 * 60 * 60 * 1000).toISOString()
    create.mutate(
      {
        name: name.trim(),
        scopes: computerAddOn
          ? ['computer:receive']
          : financeAccess
            ? ['bd:read', 'finance:read']
            : ['bd:read'],
        expiresAt,
      },
      {
        onSuccess: (resp) => {
          setCreatedToken(resp.fullToken)
        },
      },
    )
  }

  async function copyToken() {
    if (!createdToken) return
    await navigator.clipboard.writeText(createdToken)
    setCopied(true)
    toast.success('Token copied to clipboard')
  }

  if (!open) return null

  return (
    <Modal
      open
      onClose={handleClose}
      unstyled
      ariaLabel="Create access token"
      className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
    >
      <div
        className="bg-white rounded-xl shadow-xl w-full max-w-md flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {!createdToken ? (
          <>
            <div className="px-5 py-4 border-b border-border">
              <h2 className="text-lg font-medium text-ink">Generate a personal access token</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Use this token in ChatGPT, Codex, Claude Code, or any other MCP client to give it
                {isHrWorkspace
                  ? ' read-only access to attendance, leave and people data.'
                  : isProjectWorkspace
                    ? " access to your projects' internal chat, tasks and docs."
                    : ' scoped, read-only access to your BD data.'}
              </p>
            </div>
            <div className="px-5 py-4 space-y-4">
              <div>
                <label htmlFor="pat-name" className={labelClass}>
                  Name
                </label>
                <input
                  id="pat-name"
                  className={inputClass}
                  placeholder="My ChatGPT"
                  autoFocus
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={80}
                />
              </div>
              <div>
                <label htmlFor="pat-expiry" className={labelClass}>
                  Expires
                </label>
                <SelectMenu
                  value={expiryDays === null ? 'null' : String(expiryDays)}
                  options={EXPIRY_OPTIONS}
                  onChange={(v) => setExpiryDays(v === 'null' ? null : Number(v))}
                  ariaLabel="Expires"
                />
              </div>
              <div className="flex items-start gap-2.5">
                <input
                  type="checkbox"
                  id="pat-computer"
                  className="mt-0.5 w-4 h-4 rounded border-border text-ink focus:ring-ink/20"
                  checked={computerAddOn}
                  onChange={(e) => setComputerAddOn(e.target.checked)}
                />
                <label htmlFor="pat-computer" className="text-sm text-ink">
                  For the Mac add-on only
                  <span className="block text-xs text-muted-foreground">
                    Lets Claude Code on your computer pick up orders you send from Claude, like in a
                    meeting. It can't read any AgencyOS data.
                  </span>
                </label>
              </div>
              {isOwner && !computerAddOn && (
                <div className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    id="pat-finance"
                    className="w-4 h-4 rounded border-border text-ink focus:ring-ink/20"
                    checked={financeAccess}
                    onChange={(e) => setFinanceAccess(e.target.checked)}
                  />
                  <label htmlFor="pat-finance" className="text-sm text-ink">
                    Finance app access (read deliverables)
                  </label>
                </div>
              )}
            </div>
            <div className="px-5 py-3 border-t border-border flex justify-end gap-2">
              <Button variant="ghost" onClick={handleClose} disabled={create.isPending}>
                Cancel
              </Button>
              <Button onClick={handleCreate} disabled={!name.trim() || create.isPending}>
                {create.isPending ? 'Generating…' : 'Generate'}
              </Button>
            </div>
          </>
        ) : (
          <>
            <div className="px-5 py-4 border-b border-border">
              <h2 className="text-lg font-medium text-ink">Copy your token now</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                This is the only time you'll see this token. Copy it and paste it into your MCP
                client. If you lose it, revoke and generate a new one.
              </p>
            </div>
            <div className="px-5 py-4 space-y-3">
              <div className="rounded-md border border-border bg-muted px-3 py-2 font-mono text-sm break-all">
                {createdToken}
              </div>
              <Button
                variant={copied ? 'default' : 'secondary'}
                onClick={copyToken}
                className="w-full"
              >
                {copied ? (
                  <>
                    <Check className="mr-2 h-4 w-4" /> Copied
                  </>
                ) : (
                  <>
                    <Copy className="mr-2 h-4 w-4" /> Copy token
                  </>
                )}
              </Button>
            </div>
            <div className="px-5 py-3 border-t border-border flex justify-end">
              <Button onClick={handleClose}>Done</Button>
            </div>
          </>
        )}
      </div>
    </Modal>
  )
}
