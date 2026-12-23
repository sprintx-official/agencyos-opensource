import { Check, X } from 'lucide-react'
import { toast } from 'sonner'
import { EntityDetailMoreMenu } from '@/shared/components/entity-detail-more-menu'
import { OpportunityStatusSelect } from './opportunity-status-select'
import type { OpportunityInfo } from '../types'

interface OpportunityDetailHeaderProps {
  opportunity: OpportunityInfo
  titleDraft: string
  onTitleChange: (value: string) => void
  onTitleCommit: () => void
  onStatusChange: (status: string) => void
  onClose: () => void
  saveStatus: 'saved' | 'saving' | 'unsaved'
}

export function OpportunityDetailTopbar({
  opportunity,
  onStatusChange,
  onClose,
  saveStatus,
}: Pick<
  OpportunityDetailHeaderProps,
  'opportunity' | 'onStatusChange' | 'onClose' | 'saveStatus'
>) {
  const opportunityId = `OPP-${opportunity.id.slice(-4).toUpperCase()}`
  const saveLabel =
    saveStatus === 'saved' ? 'Saved' : saveStatus === 'saving' ? 'Saving…' : 'Unsaved changes'
  const copyLink = async () => {
    await navigator.clipboard?.writeText(window.location.href)
    toast.success('Opportunity link copied')
  }

  return (
    <div
      data-testid="opportunity-detail-topbar"
      className="flex min-h-12 shrink-0 items-center gap-3 border-b border-border bg-white px-4 sm:px-5"
    >
      <div className="hidden min-w-0 flex-1 items-center gap-2 text-xs text-muted md:flex">
        <span>Opportunities</span>
        <span>/</span>
        <span className="truncate text-ink/75">
          {opportunity.account?.name ?? 'Unlinked account'}
        </span>
      </div>
      <div className="flex flex-1 items-center gap-2 md:flex-none">
        <OpportunityStatusSelect
          status={opportunity.status}
          type={opportunity.type}
          onChange={onStatusChange}
          variant="inline"
        />
        <button
          type="button"
          onClick={() => navigator.clipboard?.writeText(opportunityId)}
          className="hidden rounded-md px-1.5 py-1 font-mono text-[11px] text-muted transition-colors hover:bg-warm hover:text-ink sm:inline-flex"
        >
          {opportunityId}
        </button>
        <span
          className={`hidden items-center gap-1.5 text-[11px] sm:inline-flex ${
            saveStatus === 'saved' ? 'text-tag-green-text' : 'text-tag-amber-text'
          }`}
        >
          {saveStatus === 'saved' ? (
            <Check className="size-3" />
          ) : (
            <span className="size-1.5 rounded-full bg-current" />
          )}
          {saveLabel}
        </span>
      </div>
      <EntityDetailMoreMenu entityLabel="opportunity" onCopy={() => void copyLink()} />
      <button
        type="button"
        aria-label="Close opportunity"
        onClick={onClose}
        className="grid size-8 place-items-center rounded-lg text-muted transition-colors hover:bg-warm hover:text-ink"
      >
        <X className="size-4" />
      </button>
    </div>
  )
}

export function OpportunityDetailSummary({
  titleDraft,
  onTitleChange,
  onTitleCommit,
}: Pick<OpportunityDetailHeaderProps, 'titleDraft' | 'onTitleChange' | 'onTitleCommit'>) {
  return (
    <header data-testid="opportunity-detail-summary" className="shrink-0 bg-white">
      <div className="px-5 pb-4 pt-3 sm:px-7 sm:pb-5 sm:pt-4 lg:px-8 lg:pb-4 lg:pt-5">
        <input
          aria-label="Opportunity title"
          value={titleDraft}
          onChange={(event) => onTitleChange(event.target.value)}
          onBlur={onTitleCommit}
          onKeyDown={(event) => {
            if (event.key === 'Enter') event.currentTarget.blur()
          }}
          className="w-full border-none bg-transparent font-serif text-[28px] font-normal leading-[1.15] text-ink outline-none placeholder:text-muted sm:text-[32px]"
          placeholder="Opportunity title..."
        />
      </div>
    </header>
  )
}
