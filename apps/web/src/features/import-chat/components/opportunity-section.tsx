import { useEffect, useRef } from 'react'
import { inputClass, labelClass } from '@/shared/lib/constants'
import { SelectMenu } from '@/shared/components/select-menu'
import type { ImportState, ImportAction } from '../types'

interface OpportunitySectionProps {
  state: ImportState
  dispatch: React.Dispatch<ImportAction>
}

const OPPORTUNITY_TYPE_OPTIONS = [
  { value: 'INBOUND_INQUIRY', label: 'Inbound inquiry' },
  { value: 'OUTBOUND_INQUIRY', label: 'Outbound inquiry' },
  { value: 'JOB', label: 'Job' },
]

const BUDGET_TYPE_OPTIONS = [
  { value: '', label: '—' },
  { value: 'fixed', label: 'Fixed' },
  { value: 'hourly', label: 'Hourly' },
  { value: 'monthly', label: 'Monthly' },
]

export function OpportunitySection({ state, dispatch }: OpportunitySectionProps) {
  const setField = (field: string, value: unknown) =>
    dispatch({ type: 'SET_CLIENT_FIELD', field, value })

  const stateRef = useRef(state)
  stateRef.current = state

  useEffect(() => {
    const current = stateRef.current
    if (!current.createOpportunity || current.opportunityTitle.trim()) return
    const title = current.detectedGig?.title
      ? current.detectedGig.title
      : current.accountHandle
        ? `Inquiry from @${current.accountHandle}`
        : null
    if (title) dispatch({ type: 'SET_CLIENT_FIELD', field: 'opportunityTitle', value: title })
  }, [state.createOpportunity, dispatch])

  return (
    <div className="bg-white border border-border rounded-xl px-5 py-4 space-y-4">
      <label className="flex items-center gap-2 cursor-pointer">
        <input
          type="checkbox"
          checked={state.createOpportunity}
          onChange={(e) => setField('createOpportunity', e.target.checked)}
          className="rounded border-border text-ink focus:ring-ink/20"
        />
        <span className="text-sm text-ink font-medium">
          Also create an opportunity from this chat
        </span>
      </label>

      {state.createOpportunity && (
        <div className="space-y-3 pt-1">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Type</label>
              <SelectMenu
                value={state.opportunityType}
                onChange={(value) => setField('opportunityType', value)}
                options={OPPORTUNITY_TYPE_OPTIONS}
                ariaLabel="Opportunity type"
                className="w-full"
              />
            </div>
            <div>
              <label className={labelClass}>Title</label>
              <input
                type="text"
                value={state.opportunityTitle}
                onChange={(e) => setField('opportunityTitle', e.target.value)}
                className={inputClass}
                placeholder="Opportunity title"
              />
            </div>
          </div>
          <div>
            <label className={labelClass}>Description</label>
            <textarea
              value={state.opportunityDescription}
              onChange={(e) => setField('opportunityDescription', e.target.value)}
              rows={3}
              className={inputClass + ' resize-none'}
              placeholder="What's the opportunity about?"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Budget</label>
              <input
                type="number"
                min="0"
                value={state.opportunityBudget}
                onChange={(e) => setField('opportunityBudget', e.target.value)}
                className={inputClass}
                placeholder="0"
              />
            </div>
            <div>
              <label className={labelClass}>Budget type</label>
              <SelectMenu
                value={state.opportunityBudgetType}
                onChange={(value) => setField('opportunityBudgetType', value)}
                options={BUDGET_TYPE_OPTIONS}
                ariaLabel="Budget type"
                placeholder="—"
                className="w-full"
              />
            </div>
          </div>
          <p className="text-xs text-muted">
            Account, contact, and platform will be linked automatically from the import.
          </p>
        </div>
      )}
    </div>
  )
}
