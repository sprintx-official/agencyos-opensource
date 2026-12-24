import { useState } from 'react'
import { useNavigate } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useLogTouch, useSetNextStep, useUpdateAccountFields } from '@/features/accounts/api'
import { useAuthStore } from '@/shared/lib/auth'
import { accountStatusBadge } from '@/shared/lib/constants'
import type { Account, TouchKind, User } from '@agencyos/types'

interface AccountContextMenuProps {
  account: Account
  position: { x: number; y: number }
  bdUsers: User[]
  onClose: () => void
  onStatusChange: (id: string, status: string) => void
  onAssign: (id: string, userId: string) => void
  onDelete: (id: string) => void
  onPeek: (id: string) => void
}

const TOUCH_KINDS: { kind: TouchKind; label: string }[] = [
  { kind: 'EMAIL', label: 'Email sent' },
  { kind: 'CALL', label: 'Call made' },
  { kind: 'LINKEDIN_MSG', label: 'LinkedIn msg' },
  { kind: 'MEETING', label: 'Meeting' },
  { kind: 'NOTE', label: 'Note' },
]

const NEXT_STEP_PRESETS: { label: string; days: number | 'pick' }[] = [
  { label: 'Today', days: 0 },
  { label: 'Tomorrow', days: 1 },
  { label: 'In 3 days', days: 3 },
  { label: 'Pick date…', days: 'pick' },
]

export function AccountContextMenu({
  account,
  position,
  bdUsers,
  onClose,
  onStatusChange,
  onAssign,
  onDelete,
  onPeek,
}: AccountContextMenuProps) {
  const [hovered, setHovered] = useState<string | null>(null)
  const [deleteConfirm, setDeleteConfirm] = useState(false)
  const navigate = useNavigate()
  const qc = useQueryClient()
  const isOwner = useAuthStore((s) => s.user?.role) === 'OWNER'

  const excludeMutation = useUpdateAccountFields(account.id, {
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['accounts'] })
      qc.invalidateQueries({ queryKey: ['fiverr-dashboard'] })
      toast.success(account.excludedFromStats ? 'Included in stats' : 'Excluded from stats')
    },
    onError: () => toast.error('Failed to update exclusion'),
  })

  const touchMutation = useLogTouch<{ kind: TouchKind }>(account.id, {
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['accounts'] })
      qc.invalidateQueries({ queryKey: ['account-activity', account.id] })
      toast.success('Touch logged')
    },
    onError: () => toast.error('Failed to log touch'),
  })

  const nextStepMutation = useSetNextStep(account.id, {
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['accounts'] })
      toast.success('Next step scheduled')
    },
  })

  function scheduleNextStep(dueAt: Date) {
    nextStepMutation.mutate({
      text: account.nextStep || 'Follow up',
      dueAt: dueAt.toISOString(),
    })
  }

  // Anchored to the start of today so late-day presets do not land a day early.
  function presetDueDate(days: number): Date {
    const d = new Date()
    d.setHours(0, 0, 0, 0)
    d.setDate(d.getDate() + days)
    return d
  }

  const itemCls = 'w-full text-left px-3 py-1.5 text-xs text-ink hover:bg-warm transition-colors'

  const maxX = window.innerWidth - 380
  const maxY = window.innerHeight - 360
  const x = Math.min(position.x, maxX)
  const y = Math.min(position.y, maxY)

  function copyReach() {
    if (!account.links || account.links.length === 0) {
      toast.error('No reach links')
      return
    }
    const text = account.links.map((l) => l.url).join('\n')
    void navigator.clipboard.writeText(text)
    toast.success(`${account.links.length} link${account.links.length === 1 ? '' : 's'} copied`)
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-40"
      onClick={onClose}
      onContextMenu={(e) => {
        e.preventDefault()
        onClose()
      }}
    >
      <div
        className="fixed z-50 bg-white border border-border rounded-lg shadow-lg py-1 min-w-[200px]"
        style={{ left: x, top: y }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          className={itemCls + ' flex items-center justify-between'}
          onClick={() => {
            onPeek(account.id)
            onClose()
          }}
        >
          <span>Quick Peek</span>
          <span className="text-muted text-[10px]">Space</span>
        </button>

        <div
          className="relative"
          onMouseEnter={() => setHovered('touch')}
          onMouseLeave={() => setHovered(null)}
        >
          <button data-manage="accounts" className={itemCls}>
            Log touch
            <span className="float-right text-muted">&#9656;</span>
          </button>
          {hovered === 'touch' && (
            <div className="absolute left-full top-0 ml-1 bg-white border border-border rounded-lg shadow-lg py-1 min-w-[160px]">
              {TOUCH_KINDS.map((t) => (
                <button
                  data-manage="accounts"
                  key={t.kind}
                  className={itemCls}
                  onClick={() => {
                    touchMutation.mutate({ kind: t.kind })
                    onClose()
                  }}
                >
                  {t.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div
          className="relative"
          onMouseEnter={() => setHovered('nextstep')}
          onMouseLeave={() => setHovered(null)}
        >
          <button data-manage="accounts" className={itemCls}>
            Set next step
            <span className="float-right text-muted">&#9656;</span>
          </button>
          {hovered === 'nextstep' && (
            <div className="absolute left-full top-0 ml-1 bg-white border border-border rounded-lg shadow-lg py-1 min-w-[160px]">
              {NEXT_STEP_PRESETS.map((p) => (
                <button
                  key={p.label}
                  className={itemCls}
                  onClick={() => {
                    if (p.days === 'pick') {
                      const raw = window.prompt('Due date (YYYY-MM-DD):')
                      if (!raw) return
                      // Local midnight; new Date(raw) would parse as UTC and shift the day.
                      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw.trim())
                      if (!m) {
                        toast.error('Invalid date — use YYYY-MM-DD')
                        return
                      }
                      const picked = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
                      if (Number.isNaN(picked.getTime())) {
                        toast.error('Invalid date')
                        return
                      }
                      scheduleNextStep(picked)
                    } else {
                      scheduleNextStep(presetDueDate(p.days))
                    }
                    onClose()
                  }}
                >
                  {p.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div
          className="relative"
          onMouseEnter={() => setHovered('status')}
          onMouseLeave={() => setHovered(null)}
        >
          <button className={itemCls}>
            Change Status
            <span className="float-right text-muted">&#9656;</span>
          </button>
          {hovered === 'status' && (
            <div className="absolute left-full top-0 ml-1 bg-white border border-border rounded-lg shadow-lg py-1 min-w-[160px]">
              {Object.entries(accountStatusBadge)
                .filter(([key]) => key !== account.status)
                .map(([key, badge]) => (
                  <button
                    key={key}
                    className={itemCls}
                    onClick={() => {
                      onStatusChange(account.id, key)
                      onClose()
                    }}
                  >
                    <span className={`inline-block w-2 h-2 rounded-full mr-2 ${badge.bg}`} />
                    {badge.label}
                  </button>
                ))}
            </div>
          )}
        </div>

        {bdUsers.length > 0 && (
          <div
            className="relative"
            onMouseEnter={() => setHovered('assign')}
            onMouseLeave={() => setHovered(null)}
          >
            <button data-manage="accounts" className={itemCls}>
              Assign to
              <span className="float-right text-muted">&#9656;</span>
            </button>
            {hovered === 'assign' && (
              <div className="absolute left-full top-0 ml-1 bg-white border border-border rounded-lg shadow-lg py-1 min-w-[160px]">
                {bdUsers.map((user) => (
                  <button
                    data-manage="accounts"
                    key={user.id}
                    className={itemCls}
                    onClick={() => {
                      onAssign(account.id, user.id)
                      onClose()
                    }}
                  >
                    {user.firstName} {user.lastName}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="my-1 border-t border-border" />

        {account.email && (
          <button
            className={itemCls}
            onClick={() => {
              void navigator.clipboard.writeText(account.email!)
              toast.success('Email copied')
              onClose()
            }}
          >
            Copy Email
          </button>
        )}

        <button className={itemCls} onClick={copyReach}>
          Copy reach links
        </button>

        <button
          className={itemCls}
          onClick={() => {
            navigate(`/accounts/${account.id}`)
            onClose()
          }}
        >
          View Details
        </button>

        <button
          className={itemCls}
          onClick={() => {
            window.open(`/accounts/${account.id}`, '_blank')
            onClose()
          }}
        >
          Open in New Tab
        </button>

        {isOwner && (
          <>
            <div className="my-1 border-t border-border" />
            <button
              data-manage="accounts"
              className={itemCls}
              onClick={() => {
                excludeMutation.mutate({ excludedFromStats: !account.excludedFromStats })
                onClose()
              }}
            >
              {account.excludedFromStats ? 'Include in stats' : 'Exclude from stats'}
            </button>
          </>
        )}

        <div className="my-1 border-t border-border" />

        <button
          data-manage="accounts"
          className={`w-full text-left px-3 py-1.5 text-xs transition-colors ${
            deleteConfirm
              ? 'text-red-700 bg-red-50 hover:bg-red-100 font-medium'
              : 'text-red-600 hover:bg-red-50'
          }`}
          onClick={() => {
            if (deleteConfirm) {
              onDelete(account.id)
              onClose()
            } else {
              setDeleteConfirm(true)
            }
          }}
        >
          {deleteConfirm ? 'Confirm Delete?' : 'Delete'}
        </button>
      </div>
    </div>
  )
}
