import { useState } from 'react'
import { SelectMenu } from '@/shared/components/select-menu'
import { BUDGET_TYPE_OPTIONS, inputCls, labelCls } from './opportunity-form-styles'

interface GenericBudgetFieldsProps {
  budget: string
  setBudget: (v: string) => void
  budgetType: string
  setBudgetType: (v: string) => void
  duration: string
  setDuration: (v: string) => void
}

export function GenericBudgetFields({
  budget,
  setBudget,
  budgetType,
  setBudgetType,
  duration,
  setDuration,
}: GenericBudgetFieldsProps) {
  return (
    <div className="grid grid-cols-3 gap-3">
      <div>
        <label className={labelCls}>Budget</label>
        <input
          className={inputCls}
          type="number"
          placeholder="e.g. 3000"
          value={budget}
          onChange={(e) => setBudget(e.target.value)}
        />
      </div>
      <div>
        <label className={labelCls}>Type</label>
        <SelectMenu
          value={budgetType}
          options={BUDGET_TYPE_OPTIONS}
          onChange={setBudgetType}
          ariaLabel="Budget type"
        />
      </div>
      <div>
        <label className={labelCls}>Timeline</label>
        <input
          className={inputCls}
          placeholder="e.g. 2 weeks, 1 month"
          value={duration}
          onChange={(e) => setDuration(e.target.value)}
        />
      </div>
    </div>
  )
}

interface MoreFieldsCollapsibleProps {
  techStack: string
  setTechStack: (v: string) => void
  sourceUrl: string
  setSourceUrl: (v: string) => void
  references: string
  setReferences: (v: string) => void
  additionalInfo: string
  setAdditionalInfo: (v: string) => void
}

export function MoreFieldsCollapsible({
  techStack,
  setTechStack,
  sourceUrl,
  setSourceUrl,
  references,
  setReferences,
  additionalInfo,
  setAdditionalInfo,
}: MoreFieldsCollapsibleProps) {
  const [showMore, setShowMore] = useState(false)

  return (
    <div className="border-t border-border/50 pt-3">
      <button
        type="button"
        onClick={() => setShowMore((v) => !v)}
        className="flex items-center gap-1.5 text-xs font-medium text-muted hover:text-ink transition-colors"
      >
        <svg
          className={`w-3 h-3 transition-transform ${showMore ? 'rotate-90' : ''}`}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          viewBox="0 0 24 24"
        >
          <path d="m9 18 6-6-6-6" />
        </svg>
        More fields
      </button>
      {showMore && (
        <div className="mt-3 space-y-3">
          <div>
            <label className={labelCls}>Tech Stack (comma-separated)</label>
            <input
              className={inputCls}
              placeholder="react, typescript, tailwind"
              value={techStack}
              onChange={(e) => setTechStack(e.target.value)}
            />
          </div>
          <div>
            <label className={labelCls}>Source Link</label>
            <input
              className={inputCls}
              placeholder="Link to email thread, LinkedIn DM, etc."
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
            />
          </div>
          <div>
            <label className={labelCls}>References (one per line)</label>
            <textarea
              className={`${inputCls} min-h-[50px] resize-y`}
              placeholder="Any reference links or documents"
              value={references}
              onChange={(e) => setReferences(e.target.value)}
            />
          </div>
          <div>
            <label className={labelCls}>Additional Info</label>
            <textarea
              className={`${inputCls} min-h-[50px] resize-y`}
              placeholder="Any extra context or notes"
              value={additionalInfo}
              onChange={(e) => setAdditionalInfo(e.target.value)}
            />
          </div>
        </div>
      )}
    </div>
  )
}
