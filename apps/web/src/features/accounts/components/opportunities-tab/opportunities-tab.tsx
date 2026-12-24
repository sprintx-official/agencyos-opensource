import { useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  useAccountOpportunities,
  useDeleteOpportunity,
  useOpportunityDetail,
  useSetOpportunityStatus,
  useUpdateOpportunity,
} from '@/features/accounts/api'
import { useCanSee } from '@/shared/lib/access'
import { NamesOnlyList } from '../names-only-list'
import { Money } from '@/shared/components/money'
import { OpportunityFormDialog } from '@/features/opportunities/components/opportunity-form-dialog'
import { OpportunityDetail } from '@/features/opportunities/components/opportunity-detail'
import { LostReasonDialog } from '@/features/opportunities/components/lost-reason-dialog'
import type {
  LostReason,
  OpportunityInfo,
  OpportunityStatus,
  OpportunityType,
} from '@agencyos/types'
import { OpportunitiesTable, type OpportunityRow } from './opportunities-table'
import { RowContextMenu } from './row-context-menu'

interface OpportunitiesTabProps {
  accountId: string
}

export function OpportunitiesTab({ accountId }: OpportunitiesTabProps) {
  const full = useCanSee()({ path: '/opportunities' })
  return full ? (
    <OpportunityRows accountId={accountId} />
  ) : (
    <OpportunityNames accountId={accountId} />
  )
}

function OpportunityNames({ accountId }: OpportunitiesTabProps) {
  const { data = [] } = useAccountOpportunities<OpportunityRow>(accountId)
  return <NamesOnlyList names={data.map((row) => row.title)} empty="No opportunities yet" />
}

function OpportunityRows({ accountId }: OpportunitiesTabProps) {
  const queryClient = useQueryClient()
  const [showCreate, setShowCreate] = useState(false)
  const [openId, setOpenId] = useState<string | null>(null)
  const [contextMenu, setContextMenu] = useState<{
    row: OpportunityRow
    position: { x: number; y: number }
  } | null>(null)
  const [lostPrompt, setLostPrompt] = useState<OpportunityRow | null>(null)

  const queryKey = ['accounts', accountId, 'opportunities']

  const { data: opportunities = [], isLoading } = useAccountOpportunities<OpportunityRow>(accountId)

  const detailQuery = useOpportunityDetail(openId)

  const totalBudget = useMemo(
    () => opportunities.reduce((sum, o) => sum + (o.budget ? Number(o.budget) : 0), 0),
    [opportunities],
  )

  function patchRow(id: string, patch: Partial<OpportunityRow>) {
    queryClient.setQueryData<OpportunityRow[]>(queryKey, (prev) =>
      prev?.map((row) => (row.id === id ? { ...row, ...patch } : row)),
    )
  }

  const updateMutation = useUpdateOpportunity({
    onError: () => {
      queryClient.invalidateQueries({ queryKey })
      toast.error('Failed to update opportunity')
    },
  })

  const statusMutation = useSetOpportunityStatus<{
    id: string
    status: OpportunityStatus
    lostReason?: LostReason | null
    lostNote?: string | null
  }>({
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: ['opportunity-timeline', vars.id] })
    },
    onError: () => {
      queryClient.invalidateQueries({ queryKey })
      toast.error('Failed to update status')
    },
  })

  const deleteMutation = useDeleteOpportunity({
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey })
      toast.success('Opportunity deleted')
    },
    onError: () => toast.error('Failed to delete opportunity'),
  })

  async function handleUpdateTitle(id: string, title: string) {
    if (!title) return
    patchRow(id, { title })
    await updateMutation.mutateAsync({ id, data: { title } })
  }

  async function handleUpdateType(id: string, type: OpportunityType) {
    patchRow(id, { type })
    updateMutation.mutate({ id, data: { type } })
  }

  async function handleUpdateStatus(id: string, status: OpportunityStatus) {
    if (status === 'LOST') {
      const row = opportunities.find((o) => o.id === id)
      // Always prompt for LOST, including when re-editing an already-LOST opportunity.
      if (row) {
        setLostPrompt(row)
        return
      }
    }
    patchRow(id, { status })
    queryClient.setQueryData<OpportunityInfo>(['opportunities', id], (prev) =>
      prev ? { ...prev, status } : prev,
    )
    statusMutation.mutate({ id, status })
  }

  async function handleUpdateReceivedAt(id: string, iso: string | null) {
    patchRow(id, { postedAt: iso })
    queryClient.setQueryData<OpportunityInfo>(['opportunities', id], (prev) =>
      prev ? { ...prev, postedAt: iso } : prev,
    )
    await updateMutation.mutateAsync({ id, data: { postedAt: iso } })
  }

  async function handleUpdateBudget(id: string, raw: string) {
    const trimmed = raw.trim()
    const next = trimmed === '' ? null : trimmed
    patchRow(id, { budget: next })
    const parsed = trimmed === '' ? null : Number(trimmed)
    if (parsed !== null && Number.isNaN(parsed)) {
      queryClient.invalidateQueries({ queryKey })
      toast.error('Invalid budget')
      return
    }
    await updateMutation.mutateAsync({ id, data: { budget: parsed } })
  }

  function handleContextMenu(e: React.MouseEvent, row: OpportunityRow) {
    e.preventDefault()
    setContextMenu({ row, position: { x: e.clientX, y: e.clientY } })
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="w-6 h-6 border-2 border-border border-t-ink rounded-full animate-spin" />
      </div>
    )
  }

  if (opportunities.length === 0) {
    return (
      <>
        <div className="bg-white border border-border rounded-xl p-12 text-center">
          <p className="text-muted text-sm mb-4">No opportunities yet</p>
          <button
            data-manage="accounts"
            onClick={() => setShowCreate(true)}
            className="bg-accent text-surface rounded-lg px-4 py-2 text-sm font-medium hover:bg-accent/90 transition-colors"
          >
            New Opportunity
          </button>
        </div>
        {showCreate && (
          <OpportunityFormDialog
            onClose={() => setShowCreate(false)}
            defaultAccountId={accountId}
            defaultType="INBOUND_INQUIRY"
          />
        )}
      </>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="text-sm">
          <span className="text-muted">Total value</span>{' '}
          <Money amount={totalBudget} className="font-medium text-ink" />
        </div>
        <button
          data-manage="accounts"
          onClick={() => setShowCreate(true)}
          className="flex items-center gap-1.5 bg-accent text-surface text-sm font-medium px-4 py-1.5 rounded-lg hover:bg-accent/90 transition-colors"
        >
          <svg
            className="w-3.5 h-3.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            viewBox="0 0 24 24"
          >
            <path d="M12 5v14M5 12h14" />
          </svg>
          New Opportunity
        </button>
      </div>

      <OpportunitiesTable
        opportunities={opportunities}
        onUpdateTitle={handleUpdateTitle}
        onUpdateType={handleUpdateType}
        onUpdateStatus={handleUpdateStatus}
        onUpdateBudget={handleUpdateBudget}
        onUpdateReceivedAt={handleUpdateReceivedAt}
        onOpen={setOpenId}
        onContextMenu={handleContextMenu}
      />

      {showCreate && (
        <OpportunityFormDialog
          onClose={() => setShowCreate(false)}
          defaultAccountId={accountId}
          defaultType="INBOUND_INQUIRY"
        />
      )}

      {openId && detailQuery.data && (
        <OpportunityDetail
          opportunity={detailQuery.data}
          onClose={() => {
            setOpenId(null)
            queryClient.invalidateQueries({ queryKey })
          }}
          onStatusChange={(id, status) => {
            const next = status as OpportunityStatus
            handleUpdateStatus(id, next)
          }}
        />
      )}

      {contextMenu && (
        <RowContextMenu
          position={contextMenu.position}
          onClose={() => setContextMenu(null)}
          onOpen={() => setOpenId(contextMenu.row.id)}
          onDelete={() => deleteMutation.mutate(contextMenu.row.id)}
        />
      )}

      {lostPrompt && (
        <LostReasonDialog
          opportunityTitle={lostPrompt.title}
          initialReason={lostPrompt.lostReason}
          initialNote={lostPrompt.lostNote}
          isSubmitting={statusMutation.isPending}
          onCancel={() => setLostPrompt(null)}
          onConfirm={({ lostReason, lostNote }) => {
            const id = lostPrompt.id
            patchRow(id, { status: 'LOST', lostReason, lostNote })
            queryClient.setQueryData<OpportunityInfo>(['opportunities', id], (prev) =>
              prev ? { ...prev, status: 'LOST', lostReason, lostNote } : prev,
            )
            statusMutation.mutate(
              { id, status: 'LOST', lostReason, lostNote },
              { onSuccess: () => setLostPrompt(null) },
            )
          }}
        />
      )}
    </div>
  )
}
