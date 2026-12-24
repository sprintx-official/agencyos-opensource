import { useState } from 'react'
import type { OpportunityInfo } from '../types'

interface OpportunityDetailContentProps {
  opportunity: OpportunityInfo
  descriptionDraft: string
  additionalDraft: string
  onDescriptionChange: (value: string) => void
  onDescriptionCommit: () => void
  onAdditionalChange: (value: string) => void
  onAdditionalCommit: () => void
}

export function OpportunityDetailContent({
  opportunity,
  descriptionDraft,
  additionalDraft,
  onDescriptionChange,
  onDescriptionCommit,
  onAdditionalChange,
  onAdditionalCommit,
}: OpportunityDetailContentProps) {
  const [editingDescription, setEditingDescription] = useState(false)
  const coverLetter = opportunity.metadata?.coverLetter as string | undefined

  return (
    <div className="space-y-7">
      <section data-detail-section="Description" className="scroll-mt-5">
        <h2 className="mb-4 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
          Description
        </h2>
        {editingDescription ? (
          <textarea
            aria-label="Opportunity description"
            value={descriptionDraft}
            onChange={(event) => onDescriptionChange(event.target.value)}
            onBlur={() => {
              setEditingDescription(false)
              onDescriptionCommit()
            }}
            autoFocus
            rows={7}
            className="w-full resize-y rounded-lg border border-border bg-white px-3 py-2 text-sm leading-relaxed text-ink outline-none focus:border-accent"
          />
        ) : (
          <button
            data-manage-value="opportunities"
            type="button"
            onClick={() => setEditingDescription(true)}
            className="block min-h-12 w-full rounded-lg px-3 py-2 text-left text-sm leading-relaxed text-ink/80 transition-colors hover:bg-warm/50 whitespace-pre-wrap"
          >
            {descriptionDraft || 'Click to add description…'}
          </button>
        )}
      </section>

      {coverLetter && (
        <section data-detail-section="Cover letter" className="scroll-mt-5">
          <h2 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
            Cover Letter
          </h2>
          <div className="rounded-lg border border-border bg-warm/40 p-4">
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink/80">{coverLetter}</p>
          </div>
        </section>
      )}

      {opportunity.references.length > 0 && (
        <section data-detail-section="References" className="scroll-mt-5">
          <h2 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
            References
          </h2>
          <div className="space-y-1">
            {opportunity.references.map((reference) => (
              <a
                key={reference}
                href={reference}
                target="_blank"
                rel="noopener noreferrer"
                className="block truncate text-xs text-accent hover:underline"
              >
                {reference}
              </a>
            ))}
          </div>
        </section>
      )}

      <section
        data-detail-section="BD notes"
        data-manage-value="opportunities"
        className="scroll-mt-5"
      >
        <h2 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
          BD Notes &amp; Corrections
        </h2>
        <textarea
          aria-label="BD notes and corrections"
          value={additionalDraft}
          onChange={(event) => onAdditionalChange(event.target.value)}
          onBlur={onAdditionalCommit}
          placeholder="Add corrections, client context, fit notes, or decision reasoning…"
          rows={5}
          className="w-full resize-y rounded-xl border border-border bg-warm/35 px-3 py-2.5 text-sm leading-relaxed text-ink/80 outline-none focus:border-accent"
        />
      </section>
    </div>
  )
}
