import { useCallback, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Modal } from '@/shared/components/modal'
import {
  ENTITY_DETAIL_OVERLAY_CLASS,
  ENTITY_DETAIL_PANEL_CLASS,
} from '@/shared/components/entity-detail-shell'
import { LostReasonDialog } from './components/lost-reason-dialog'
import { OpportunityDetail } from './components/opportunity-detail'
import { useOpportunityQuery, useUpdateOpportunityStatus } from './api'
import type { OpportunityInfo } from './types'

const LIST_QUERY_KEYS = [
  'opportunities-pipeline',
  'opportunities-inbox',
  'opportunities-inbox-count',
  'opportunities-list',
  'fiverr-dashboard',
] as const

type ReasonPrompt = {
  status: 'LOST' | 'SKIPPED'
  opportunity: OpportunityInfo
}

export default function OpportunityDetailModal() {
  const { opportunityId } = useParams<{ opportunityId: string }>()
  const navigate = useNavigate()
  const location = useLocation()
  const queryClient = useQueryClient()
  const [reasonPrompt, setReasonPrompt] = useState<ReasonPrompt | null>(null)
  const hasBackground = !!(location.state as { backgroundLocation?: unknown } | null)
    ?.backgroundLocation

  const handleClose = useCallback(() => {
    if (hasBackground) navigate(-1)
    else navigate('/opportunities')
  }, [hasBackground, navigate])

  const opportunityQuery = useOpportunityQuery(opportunityId)

  const invalidateLists = useCallback(() => {
    for (const queryKey of LIST_QUERY_KEYS) {
      queryClient.invalidateQueries({ queryKey: [queryKey] })
    }
    if (opportunityId) {
      queryClient.invalidateQueries({ queryKey: ['opportunity-timeline', opportunityId] })
    }
  }, [opportunityId, queryClient])

  const statusMutation = useUpdateOpportunityStatus({
    onSuccess: (_response, variables) => {
      queryClient.setQueryData<OpportunityInfo>(['opportunities', variables.id], (current) =>
        current
          ? {
              ...current,
              status: variables.status as OpportunityInfo['status'],
              lostReason: variables.lostReason ?? current.lostReason,
              lostNote: variables.lostNote ?? current.lostNote,
            }
          : current,
      )
      invalidateLists()
    },
    onError: () => toast.error('Failed to update status'),
  })

  function handleStatusChange(id: string, status: string) {
    const opportunity = opportunityQuery.data
    if ((status === 'LOST' || status === 'SKIPPED') && opportunity) {
      setReasonPrompt({ opportunity, status })
      return
    }
    statusMutation.mutate({ id, status })
  }

  const opportunity = opportunityQuery.data
  return (
    <>
      <Modal open onClose={handleClose} className={ENTITY_DETAIL_OVERLAY_CLASS}>
        <div className={ENTITY_DETAIL_PANEL_CLASS}>
          {opportunityQuery.isLoading ? (
            <CenteredDetailState>
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-border border-t-accent" />
            </CenteredDetailState>
          ) : opportunity ? (
            <OpportunityDetail
              opportunity={opportunity}
              onClose={handleClose}
              onStatusChange={handleStatusChange}
              onUpdated={(updated) => {
                queryClient.setQueryData(['opportunities', updated.id], updated)
                invalidateLists()
              }}
              embedded
            />
          ) : (
            <CenteredDetailState>
              <p className="text-sm text-muted">Opportunity not found</p>
              <button onClick={handleClose} className="text-sm text-ink underline">
                Back to Opportunities
              </button>
            </CenteredDetailState>
          )}
        </div>
      </Modal>

      {reasonPrompt ? (
        <LostReasonDialog
          mode={reasonPrompt.status === 'SKIPPED' ? 'skipped' : 'lost'}
          opportunityTitle={reasonPrompt.opportunity.title}
          initialReason={reasonPrompt.opportunity.lostReason}
          initialNote={reasonPrompt.opportunity.lostNote}
          isSubmitting={statusMutation.isPending}
          onCancel={() => setReasonPrompt(null)}
          onConfirm={({ lostReason, lostNote }) => {
            statusMutation.mutate(
              {
                id: reasonPrompt.opportunity.id,
                status: reasonPrompt.status,
                lostReason,
                lostNote,
              },
              { onSuccess: () => setReasonPrompt(null) },
            )
          }}
        />
      ) : null}
    </>
  )
}

function CenteredDetailState({ children }: { children: React.ReactNode }) {
  return <div className="flex h-full flex-col items-center justify-center gap-3">{children}</div>
}
