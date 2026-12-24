import { Modal } from '@/shared/components/modal'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import {
  useAccountActivityPage,
  useAccountContacts,
  useLogTouch,
  useSetNextStep,
  useUpdateAccountFields,
} from '@/features/accounts/api'
import { getAvatarColor, getInitials } from '@/shared/lib/utils'
import type { Account, AccountActivityEntry, TouchKind } from '@agencyos/types'
import { DrawerContacts } from './drawer-contacts'
import { DrawerFields } from './drawer-fields'

const STEPPER = ['PROSPECT', 'INQUIRY', 'CONTACTED', 'ENGAGED', 'ACTIVE'] as const

export function QuickPeekDrawer({
  accountId,
  accounts,
  onClose,
  onNavigate,
  bdUsers,
}: {
  accountId: string
  accounts: Account[]
  onClose: () => void
  onNavigate: (id: string) => void
  bdUsers: { id: string; firstName: string; lastName: string }[]
}) {
  const navigate = useNavigate()
  const qc = useQueryClient()

  const account = accounts.find((a) => a.id === accountId)

  const [editingName, setEditingName] = useState(false)
  const [nameValue, setNameValue] = useState('')
  const [activityPage, setActivityPage] = useState(1)
  const [allActivity, setAllActivity] = useState<AccountActivityEntry[]>([])
  const lastAccountIdRef = useRef(accountId)
  const nextStepToast = useRef('')

  useEffect(() => {
    setActivityPage(1)
    setAllActivity([])
    lastAccountIdRef.current = accountId
  }, [accountId])

  const { data: contacts = [] } = useAccountContacts(accountId)
  const { data: activityData } = useAccountActivityPage(accountId, activityPage)

  useEffect(() => {
    if (activityData?.data) {
      const items = activityData.data
      const isAccountReset = lastAccountIdRef.current !== accountId
      setAllActivity((prev) => {
        if (activityPage === 1 && (isAccountReset || prev.length === 0)) return items
        const existingIds = new Set(prev.map((a) => a.id))
        const merged = [...prev]
        for (const a of items) {
          if (!existingIds.has(a.id)) merged.push(a)
        }
        return merged
      })
    }
  }, [activityData, activityPage, accountId])

  const activityPagination = activityData?.pagination

  const fieldMutation = useUpdateAccountFields(accountId, {
    onSuccess: () => qc.invalidateQueries({ queryKey: ['accounts'] }),
    onError: () => toast.error('Failed to update account'),
  })

  const touchMutation = useLogTouch<{ kind: TouchKind; note?: string | null }>(accountId, {
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['accounts'] })
      qc.invalidateQueries({ queryKey: ['account-activity', accountId] })
      setActivityPage(1)
      setAllActivity([])
      toast.success('Touch logged')
    },
    onError: () => toast.error('Failed to log touch'),
  })

  const nextStepMutation = useSetNextStep(accountId, {
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['accounts'] })
      toast.success(nextStepToast.current)
    },
  })

  function snooze(days: number) {
    const d = new Date()
    d.setHours(0, 0, 0, 0)
    d.setDate(d.getDate() + days)
    nextStepToast.current = 'Next step snoozed'
    // Preserve existing text to avoid a zombie next-step record.
    nextStepMutation.mutate({ text: account?.nextStep ?? 'Follow up', dueAt: d.toISOString() })
  }

  function markDone() {
    nextStepToast.current = 'Next step cleared'
    nextStepMutation.mutate({ text: null, dueAt: null })
  }

  const assignMutation = useUpdateAccountFields(accountId, {
    onSuccess: () => qc.invalidateQueries({ queryKey: ['accounts'] }),
    onError: () => toast.error('Failed to assign owner'),
  })

  const { prev, next } = useMemo(() => {
    const idx = accounts.findIndex((a) => a.id === accountId)
    return {
      prev: idx > 0 ? accounts[idx - 1].id : null,
      next: idx >= 0 && idx < accounts.length - 1 ? accounts[idx + 1].id : null,
    }
  }, [accounts, accountId])

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (
        !(e.target instanceof HTMLElement) ||
        e.target.closest('[role=dialog]')?.getAttribute('aria-label') !== 'Account details'
      )
        return
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      if (e.key.toLowerCase() === 'j' && next) onNavigate(next)
      if (e.key.toLowerCase() === 'k' && prev) onNavigate(prev)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onNavigate, prev, next])

  if (!account) return null

  const initials = getInitials(account.name)
  const avatarColor = getAvatarColor(account.name)
  const activeStepperIdx = STEPPER.indexOf(account.status as (typeof STEPPER)[number])
  const sideState =
    account.status === 'INACTIVE' ? 'Paused' : account.status === 'CHURNED' ? 'Churned' : null

  function saveName() {
    const trimmed = nameValue.trim()
    if (trimmed && trimmed !== account!.name) fieldMutation.mutate({ name: trimmed })
    setEditingName(false)
  }

  return (
    <Modal
      open
      onClose={onClose}
      unstyled
      ariaLabel="Account details"
      className="fixed inset-0 flex justify-end bg-ink/20"
    >
      <aside className="fixed right-0 top-0 bottom-0 w-[400px] max-w-full z-50 bg-white border-l border-border shadow-xl flex flex-col overflow-hidden pt-[env(safe-area-inset-top,0px)] safe-bottom">
        <div className="px-5 pt-5 pb-3 flex items-start justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center text-xs font-semibold shrink-0 ${avatarColor}`}
            >
              {initials}
            </div>
            <div className="min-w-0">
              {editingName ? (
                <input
                  autoFocus
                  className="text-[15px] font-semibold leading-tight border-b border-ink/30 outline-none w-full"
                  value={nameValue}
                  onChange={(e) => setNameValue(e.target.value)}
                  onBlur={saveName}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') saveName()
                    if (e.key === 'Escape') setEditingName(false)
                  }}
                />
              ) : (
                <button
                  data-manage-value="accounts"
                  className="group flex items-center gap-1 text-left"
                  onClick={() => {
                    setNameValue(account.name)
                    setEditingName(true)
                  }}
                >
                  <p className="text-[15px] font-semibold leading-tight truncate">{account.name}</p>
                  <svg
                    className="w-3 h-3 text-muted opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    viewBox="0 0 24 24"
                  >
                    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                  </svg>
                </button>
              )}
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              className="text-xs px-2 py-1 rounded hover:bg-warm"
              onClick={() => navigate(`/accounts/${account.id}`)}
            >
              ↗ Open
            </button>
            <button
              className="text-xs px-2 py-1 rounded hover:bg-warm"
              onClick={onClose}
              aria-label="Close"
            >
              ×
            </button>
          </div>
        </div>

        <div className="px-5 pb-4">
          <div className="flex items-center gap-1">
            {STEPPER.map((s, i) => {
              const filled = activeStepperIdx >= 0 && i <= activeStepperIdx && !sideState
              return (
                <button
                  data-manage-value="accounts"
                  key={s}
                  className={`flex-1 h-1.5 rounded-full transition-colors hover:opacity-70 ${filled ? 'bg-blue-600' : 'bg-border'}`}
                  onClick={() => fieldMutation.mutate({ status: s })}
                  title={s.charAt(0) + s.slice(1).toLowerCase()}
                />
              )
            })}
          </div>
          <div className="flex justify-between text-[10px] text-muted mt-1.5 uppercase tracking-wider">
            {STEPPER.map((s) => (
              <span key={s} className={s === account.status ? 'text-ink' : ''}>
                {s.charAt(0) + s.slice(1).toLowerCase()}
              </span>
            ))}
          </div>
          {sideState && (
            <div className="mt-2">
              <span
                className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                  sideState === 'Paused' ? 'bg-gray-100 text-gray-700' : 'bg-red-50 text-red-700'
                }`}
              >
                {sideState}
              </span>
            </div>
          )}
        </div>

        <div className="h-px bg-border" />

        <div className="flex-1 overflow-y-auto">
          <DrawerFields
            account={account}
            bdUsers={bdUsers}
            onField={(data) => fieldMutation.mutate(data)}
            onAssign={(userId) => assignMutation.mutate({ primaryOwnerId: userId || null })}
          />

          <div className="h-px bg-border" />

          <DrawerContacts contacts={contacts} />

          <div className="h-px bg-border" />

          <div className="px-5 py-4 space-y-2">
            <p className="text-[10px] text-muted uppercase tracking-wider font-medium">Next step</p>
            <div className="border border-border rounded-lg px-3 py-2 flex items-center justify-between">
              <p className="text-[13px]">
                {account.nextStep || <span className="text-muted">—</span>}
              </p>
              {account.nextStepDueAt && (
                <span
                  className={`text-[11px] ${new Date(account.nextStepDueAt) < new Date() ? 'text-amber-600' : 'text-muted'}`}
                >
                  due {new Date(account.nextStepDueAt).toLocaleDateString()}
                </span>
              )}
            </div>
            <div className="flex gap-2 pt-1 flex-wrap">
              <TouchButton label="Email" onClick={() => touchMutation.mutate({ kind: 'EMAIL' })} />
              <TouchButton label="Call" onClick={() => touchMutation.mutate({ kind: 'CALL' })} />
              <TouchButton
                label="LinkedIn"
                onClick={() => touchMutation.mutate({ kind: 'LINKEDIN_MSG' })}
              />
              <TouchButton
                label="Meeting"
                onClick={() => touchMutation.mutate({ kind: 'MEETING' })}
              />
              <TouchButton label="Snooze 3d" onClick={() => snooze(3)} />
              <TouchButton label="Mark done" onClick={() => markDone()} />
            </div>
          </div>

          <div className="h-px bg-border" />

          <div className="px-5 py-4 space-y-3">
            <p className="text-[10px] text-muted uppercase tracking-wider font-medium">Activity</p>
            {allActivity.length === 0 && <p className="text-[12px] text-muted">No activity yet</p>}
            {allActivity.map((a) => (
              <div key={a.id} className="flex gap-3">
                <span className="w-1.5 h-1.5 rounded-full bg-gray-300 mt-2 shrink-0" />
                <div className="flex-1">
                  <p className="text-[12.5px]">{a.description}</p>
                  <p className="text-[11px] text-muted">
                    {new Date(a.createdAt).toLocaleString()}
                    {a.user && ` · ${a.user.firstName}`}
                  </p>
                </div>
              </div>
            ))}
            {activityPagination && activityPagination.page < activityPagination.totalPages && (
              <button
                className="text-[11px] text-muted hover:text-ink underline"
                onClick={() => setActivityPage((p) => p + 1)}
              >
                Load more
              </button>
            )}
          </div>
        </div>

        <div className="px-5 py-2 border-t border-border">
          <p className="text-[10px] text-muted text-center">
            <kbd className="px-1 py-0.5 rounded border border-border text-[9px]">J</kbd>{' '}
            <kbd className="px-1 py-0.5 rounded border border-border text-[9px]">K</kbd> navigate ·{' '}
            <kbd className="px-1 py-0.5 rounded border border-border text-[9px]">Esc</kbd> close
          </p>
        </div>
      </aside>
    </Modal>
  )
}

function TouchButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="text-[11px] px-2.5 py-1 rounded-full bg-white border border-border hover:bg-warm"
    >
      {label}
    </button>
  )
}
