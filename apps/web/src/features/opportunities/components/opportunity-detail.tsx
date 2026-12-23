import { useEffect, useState } from 'react'
import { isBdEquivalent } from '@agencyos/types'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useUpdateOpportunity } from '../api'
import { useAuthStore } from '@/shared/lib/auth'
import { Modal } from '@/shared/components/modal'
import {
  ENTITY_DETAIL_OVERLAY_CLASS,
  ENTITY_DETAIL_PANEL_CLASS,
} from '@/shared/components/entity-detail-shell'
import { EntityActivityPanel } from '@/shared/components/entity-activity/entity-activity-panel'
import { OpportunityDetailContent } from './opportunity-detail-content'
import { OpportunityDetailTopbar, OpportunityDetailSummary } from './opportunity-detail-header'
import { OpportunityDetailLayout } from './opportunity-detail-layout'
import { OpportunityDetailProperties } from './opportunity-detail-properties'
import type { OpportunityInfo } from '../types'

interface OpportunityDetailProps {
  opportunity: OpportunityInfo
  onClose: () => void
  onStatusChange: (id: string, status: string) => void
  onUpdated?: (opportunity: OpportunityInfo) => void
  embedded?: boolean
}

export function OpportunityDetail({
  opportunity,
  onClose,
  onStatusChange,
  onUpdated,
  embedded = false,
}: OpportunityDetailProps) {
  const queryClient = useQueryClient()
  const user = useAuthStore((state) => state.user)
  const [titleDraft, setTitleDraft] = useState(opportunity.title)
  const [descriptionDraft, setDescriptionDraft] = useState(opportunity.description)
  const [additionalDraft, setAdditionalDraft] = useState(opportunity.additionalInfo ?? '')
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'unsaved'>('saved')

  useEffect(() => {
    setTitleDraft(opportunity.title)
    setDescriptionDraft(opportunity.description)
    setAdditionalDraft(opportunity.additionalInfo ?? '')
    setSaveStatus('saved')
  }, [opportunity.id, opportunity.title, opportunity.description, opportunity.additionalInfo])

  const updateMutation = useUpdateOpportunity({
    onSuccess: async (response) => {
      onUpdated?.(response.data.data)
      setSaveStatus('saved')
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['opportunities-list'] }),
        queryClient.invalidateQueries({ queryKey: ['opportunities-pipeline'] }),
        queryClient.invalidateQueries({ queryKey: ['opportunities-inbox'] }),
        queryClient.invalidateQueries({ queryKey: ['opportunities-inbox-count'] }),
        queryClient.invalidateQueries({ queryKey: ['opportunities', opportunity.id] }),
        queryClient.invalidateQueries({ queryKey: ['opportunity-timeline', opportunity.id] }),
        queryClient.invalidateQueries({ queryKey: ['opportunities-subcategory-groups'] }),
        queryClient.invalidateQueries({ queryKey: ['fiverr-dashboard'] }),
      ])
    },
    onError: () => {
      setSaveStatus('unsaved')
      toast.error('Failed to update opportunity')
    },
  })

  const update = (data: Record<string, unknown>) => {
    setSaveStatus('saving')
    updateMutation.mutate({ id: opportunity.id, data })
  }
  const commitTitle = () => {
    const title = titleDraft.trim()
    if (!title) {
      setTitleDraft(opportunity.title)
      return
    }
    if (title !== opportunity.title) update({ title })
  }
  const commitDescription = () => {
    if (descriptionDraft !== opportunity.description) update({ description: descriptionDraft })
  }
  const commitAdditional = () => {
    const additionalInfo = additionalDraft.trim()
    if (additionalInfo !== (opportunity.additionalInfo ?? '')) {
      update({ additionalInfo: additionalInfo || null })
    }
  }
  const canComment =
    user?.role === 'OWNER' ||
    isBdEquivalent(user?.role) ||
    (user?.role === 'BUILDER' && opportunity.assignedToId === user.id)

  const detail = (
    <OpportunityDetailLayout
      topbar={
        <OpportunityDetailTopbar
          opportunity={opportunity}
          onStatusChange={(status) => onStatusChange(opportunity.id, status)}
          onClose={onClose}
          saveStatus={saveStatus}
        />
      }
      summary={
        <OpportunityDetailSummary
          titleDraft={titleDraft}
          onTitleChange={(value) => {
            setTitleDraft(value)
            setSaveStatus('unsaved')
          }}
          onTitleCommit={commitTitle}
        />
      }
      properties={
        <OpportunityDetailProperties
          opportunity={opportunity}
          onStatusChange={onStatusChange}
          onUpdate={update}
          onUpdated={onUpdated ?? (() => {})}
        />
      }
      content={
        <OpportunityDetailContent
          opportunity={opportunity}
          descriptionDraft={descriptionDraft}
          additionalDraft={additionalDraft}
          onDescriptionChange={(value) => {
            setDescriptionDraft(value)
            setSaveStatus('unsaved')
          }}
          onDescriptionCommit={commitDescription}
          onAdditionalChange={(value) => {
            setAdditionalDraft(value)
            setSaveStatus('unsaved')
          }}
          onAdditionalCommit={commitAdditional}
        />
      }
      activity={
        <EntityActivityPanel
          entityId={opportunity.id}
          basePath={`/opportunities/${opportunity.id}`}
          cacheKey="opportunity-timeline"
          commentsCacheKey="opportunity-comments"
          accountId={opportunity.accountId}
          canComment={canComment}
          panel
        />
      }
    />
  )

  if (embedded) return detail

  return (
    <Modal open onClose={onClose} className={ENTITY_DETAIL_OVERLAY_CLASS}>
      <div className={ENTITY_DETAIL_PANEL_CLASS}>{detail}</div>
    </Modal>
  )
}
