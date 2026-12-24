import { useCanManage } from '@/shared/lib/access'
import { Modal } from '@/shared/components/modal'
import { useState, useRef, useCallback, useEffect } from 'react'
import { useParams, useNavigate, useLocation } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { extractErrorMessage } from '@/shared/lib/api'
import { useAuthStore } from '@/shared/lib/auth'
import { useLedMemberIds } from '@/shared/hooks/use-led-member-ids'
import { useBlockerLock } from '@/features/blockers/hooks/use-blocker-lock'
import { BlockerHeader } from './components/blocker-header'
import { BlockerSidebar } from './components/blocker-sidebar'
import {
  useBlocker,
  useBlockerAccounts,
  useBlockerDeliverableOptions,
  useBlockerProjects,
  useBlockerUsers,
  useDeleteBlocker,
  useSaveBlockerFields,
} from './hooks/use-blockers'
import type { BlockerInfo } from './types'

function ModalShell({ onClose, children }: { onClose: () => void; children: React.ReactNode }) {
  return (
    <Modal
      open
      onClose={onClose}
      unstyled
      ariaLabel="Blocker details"
      className="fixed inset-0 z-50 flex items-stretch justify-center bg-black/40 sm:items-center sm:p-6"
    >
      <div className="flex h-full w-full flex-col overflow-hidden bg-white shadow-2xl sm:h-[90vh] sm:max-h-[920px] sm:w-[92vw] sm:max-w-[1080px] sm:rounded-2xl">
        {children}
      </div>
    </Modal>
  )
}

function CenterState({ onClose, message }: { onClose: () => void; message?: string }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3">
      {message ? (
        <>
          <p className="text-sm text-muted">{message}</p>
          <button onClick={onClose} className="text-sm text-ink underline">
            Back to Blockers
          </button>
        </>
      ) : (
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-border border-t-accent" />
      )}
    </div>
  )
}

const TEXTAREA_MIN_HEIGHT = 56
const TEXTAREA_MAX_HEIGHT = 360

function AutoresizeTextarea({
  value,
  onChange,
  placeholder,
  disabled,
}: {
  value: string
  onChange: (v: string) => void
  placeholder: string
  disabled: boolean
}) {
  const ref = useRef<HTMLTextAreaElement>(null)
  const resize = (el: HTMLTextAreaElement) => {
    el.style.height = 'auto'
    const next = Math.min(Math.max(el.scrollHeight, TEXTAREA_MIN_HEIGHT), TEXTAREA_MAX_HEIGHT)
    el.style.height = `${next}px`
    el.style.overflowY = el.scrollHeight > TEXTAREA_MAX_HEIGHT ? 'auto' : 'hidden'
  }
  useEffect(() => {
    if (ref.current) resize(ref.current)
  }, [value])

  return (
    <textarea
      ref={ref}
      value={value}
      onChange={(e) => {
        resize(e.target)
        onChange(e.target.value)
      }}
      placeholder={placeholder}
      readOnly={disabled}
      className="w-full text-[15px] leading-relaxed text-ink bg-transparent border-0 rounded-lg px-3 py-2.5 resize-none outline-none transition-colors placeholder:text-muted placeholder:italic hover:bg-warm/40 focus:bg-warm/50"
      style={{ maxHeight: `${TEXTAREA_MAX_HEIGHT}px` }}
    />
  )
}

function Banner({ tone, children }: { tone: 'amber' | 'rose'; children: React.ReactNode }) {
  const cls =
    tone === 'amber'
      ? 'bg-amber-50 border-amber-200 text-amber-800'
      : 'bg-rose-50 border-rose-200 text-rose-800'
  const dot = tone === 'amber' ? 'bg-amber-400 animate-pulse' : 'bg-rose-400'
  return (
    <div
      className={`mx-6 sm:mx-7 mt-3 px-4 py-2.5 border rounded-lg text-xs flex items-center gap-2 ${cls}`}
    >
      <span className={`w-2 h-2 rounded-full ${dot}`} />
      <span>{children}</span>
    </div>
  )
}

export default function BlockerDetailModal() {
  const { blockerId } = useParams<{ blockerId: string }>()
  const navigate = useNavigate()
  const location = useLocation()
  const queryClient = useQueryClient()
  const { mutateAsync: saveFields } = useSaveBlockerFields(blockerId)
  const user = useAuthStore((s) => s.user)

  const hasBackground = !!(location.state as { backgroundLocation?: unknown } | null)
    ?.backgroundLocation
  const handleClose = useCallback(() => {
    if (hasBackground) navigate(-1)
    else navigate('/blockers')
  }, [hasBackground, navigate])

  const { data: blocker, isLoading } = useBlocker(blockerId)
  const { data: users = [] } = useBlockerUsers()
  const { data: projects = [] } = useBlockerProjects()
  const { data: accounts = [] } = useBlockerAccounts()
  const { data: deliverables = [] } = useBlockerDeliverableOptions()
  const deleteMutation = useDeleteBlocker(handleClose)

  const { isLocked, lockedBy, isOwnLock, connection } = useBlockerLock(blockerId ?? '')
  const ledMemberIds = useLedMemberIds()
  const roleCanEdit =
    user?.role !== 'BUILDER' ||
    blocker?.assignedToId === user?.id ||
    (!!blocker && ledMemberIds.has(blocker.assignedToId))
  const mayManageBlockers = useCanManage('blockers')
  const canEdit =
    mayManageBlockers && (!isLocked || isOwnLock) && roleCanEdit && connection === 'connected'

  const [localBlocker, setLocalBlocker] = useState<BlockerInfo | null>(null)
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'unsaved'>('saved')

  const pendingFieldsRef = useRef<Record<string, unknown>>({})
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    setLocalBlocker(null)
    pendingFieldsRef.current = {}
  }, [blockerId])

  useEffect(() => {
    if (!blocker) return
    setLocalBlocker((prev) => {
      if (!prev) return blocker
      const pending = pendingFieldsRef.current
      return { ...blocker, ...pending } as BlockerInfo
    })
  }, [blocker])

  const flushSave = useCallback(async () => {
    const fields = { ...pendingFieldsRef.current }
    if (Object.keys(fields).length === 0) return
    setSaveStatus('saving')
    try {
      await saveFields(fields)
      for (const key of Object.keys(fields)) {
        if (pendingFieldsRef.current[key] === fields[key]) {
          delete pendingFieldsRef.current[key]
        }
      }
      queryClient.invalidateQueries({ queryKey: ['blocker', blockerId] })
      queryClient.invalidateQueries({ queryKey: ['blockers'] })
      setSaveStatus(Object.keys(pendingFieldsRef.current).length === 0 ? 'saved' : 'unsaved')
    } catch (err) {
      setSaveStatus('unsaved')
      toast.error(extractErrorMessage(err, 'Failed to save changes'))
    }
  }, [blockerId, queryClient, saveFields])

  const handleFieldChange = useCallback(
    (key: string, value: unknown) => {
      if (!canEdit) return
      pendingFieldsRef.current[key] = value
      setLocalBlocker((prev) => (prev ? ({ ...prev, [key]: value } as BlockerInfo) : prev))
      setSaveStatus('unsaved')
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
      saveTimerRef.current = setTimeout(() => flushSave(), 2000)
    },
    [flushSave, canEdit],
  )

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
      void flushSave()
    }
  }, [flushSave])

  if (isLoading) {
    return (
      <ModalShell onClose={handleClose}>
        <CenterState onClose={handleClose} />
      </ModalShell>
    )
  }
  if (!blocker) {
    return (
      <ModalShell onClose={handleClose}>
        <CenterState onClose={handleClose} message="Blocker not found" />
      </ModalShell>
    )
  }

  const display = localBlocker ?? blocker
  if (!display) {
    return (
      <ModalShell onClose={handleClose}>
        <CenterState onClose={handleClose} />
      </ModalShell>
    )
  }

  return (
    <ModalShell onClose={handleClose}>
      <BlockerHeader
        blocker={display}
        users={users}
        onFieldChange={handleFieldChange}
        onDelete={() => deleteMutation.mutate(display.id)}
        onClose={handleClose}
        saveStatus={saveStatus}
        canEdit={canEdit}
        canDelete={
          !!user &&
          (user.role !== 'BUILDER' ||
            display.assignedById === user.id ||
            ledMemberIds.has(display.assignedToId))
        }
      />

      {isLocked && !isOwnLock && roleCanEdit && connection === 'connected' && (
        <Banner tone="amber">
          <strong>{lockedBy}</strong> is editing this blocker
        </Banner>
      )}
      {connection === 'disconnected' && roleCanEdit && (
        <Banner tone="rose">Lost connection — your edits won't sync until you reconnect.</Banner>
      )}

      <div className="flex flex-1 overflow-hidden">
        <div className="flex-1 overflow-y-auto px-6 sm:px-9 py-7 space-y-7 min-h-0">
          <section>
            <h2 className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted mb-2">
              Description
            </h2>
            <AutoresizeTextarea
              value={display.description ?? ''}
              onChange={(v) => handleFieldChange('description', v)}
              placeholder="Describe what is blocked…"
              disabled={!canEdit}
            />
          </section>

          <section>
            <h2 className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted mb-2">
              Caused by
            </h2>
            <AutoresizeTextarea
              value={display.blockerFrom ?? ''}
              onChange={(v) => handleFieldChange('blockerFrom', v)}
              placeholder="Who or what caused this blocker…"
              disabled={!canEdit}
            />
          </section>
        </div>

        <div className="flex w-[260px] min-w-[260px] flex-col overflow-y-auto p-5 bg-surface border-l border-border">
          <BlockerSidebar
            blocker={display}
            projects={projects}
            accounts={accounts}
            deliverables={deliverables}
            onFieldChange={handleFieldChange}
            canEdit={canEdit}
          />
        </div>
      </div>
    </ModalShell>
  )
}
