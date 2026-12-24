import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import type { PortfolioCaseStudy, PortfolioEntryDetail } from '@agencyos/types'
import { hexColorSchema, portfolioCaseStudySchema } from '@agencyos/validation'
import {
  MultiSelectPopover,
  type MultiSelectOption,
} from '@/shared/components/multi-select-popover'
import type { PortfolioCaseStudyWriteInput } from '../../api/portfolio-api'
import { Field, inputClass, SectionCard } from './case-study-fields'
import { emptyCaseStudy, nameLeaks } from './case-study-helpers'
import { CaseStudyMedia, type MediaHandlers } from './case-study-media'
import { CaseStudyDesignQuote, CaseStudyStorySections } from './case-study-sections'
import { PrivateShareLink, VisibilityControl } from './case-study-visibility'

function ColorField({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange: (value: string) => void
}) {
  const valid = /^#[0-9a-f]{6}$/i.test(value)
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-medium text-[#353530]">{label}</span>
      <div className="flex items-center gap-2">
        <span
          aria-hidden="true"
          className="h-9 w-9 shrink-0 rounded-lg border"
          style={{ background: valid ? value : '#fff' }}
        />
        <input
          aria-label={label}
          className={`${inputClass} font-mono`}
          onChange={(event) => onChange(event.target.value)}
          placeholder="#C2000A"
          value={value}
        />
      </div>
    </label>
  )
}

export function CaseStudyEditor({
  entry,
  nextOptions,
  saving = false,
  onSave,
  media,
  onRegenerateToken,
  regenerating = false,
}: {
  entry: PortfolioEntryDetail
  nextOptions: MultiSelectOption[]
  saving?: boolean
  onSave: (input: PortfolioCaseStudyWriteInput) => void | Promise<void>
  media: MediaHandlers
  onRegenerateToken: () => void
  regenerating?: boolean
}) {
  const [visibility, setVisibility] = useState(entry.visibility)
  const [anonymousName, setAnonymousName] = useState(entry.anonymousName)
  const [tagline, setTagline] = useState(entry.tagline)
  const [accentColor, setAccentColor] = useState(entry.accentColor ?? '')
  const [heroBg, setHeroBg] = useState(entry.heroBg ?? '')
  const [draft, setDraft] = useState<PortfolioCaseStudy>(entry.caseStudy ?? emptyCaseStudy)
  const [error, setError] = useState<string | null>(null)
  const set = <K extends keyof PortfolioCaseStudy>(key: K, value: PortfolioCaseStudy[K]) =>
    setDraft((current) => ({ ...current, [key]: value }))

  function fail(message: string) {
    setError(message)
    toast.error(message)
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    for (const [label, value] of [
      ['Accent colour', accentColor],
      ['Hero background', heroBg],
    ] as const) {
      if (value.trim() && !hexColorSchema.safeParse(value).success) {
        return fail(`${label}: use a hex colour like #C2000A`)
      }
    }
    if (visibility === 'ANONYMOUS' && !anonymousName.trim()) {
      return fail('Anonymous case studies need an anonymous name')
    }
    const parsed = portfolioCaseStudySchema.safeParse(draft)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      return fail(`${issue.path.join(' › ') || 'Case study'}: ${issue.message}`)
    }
    setError(null)
    void onSave({
      visibility,
      anonymousName: anonymousName.trim(),
      tagline: tagline.trim(),
      accentColor: accentColor.trim() || null,
      heroBg: heroBg.trim() || null,
      caseStudy: parsed.data,
    })
  }

  const leaks = nameLeaks(anonymousName, entry.title)

  return (
    <form
      className="space-y-6"
      id="case-study-form"
      data-manage-value="portfolio"
      onSubmit={submit}
    >
      <SectionCard
        title="Case study page"
        description="Builds the /work page on the website. Use only facts from the case study."
      >
        <VisibilityControl onChange={setVisibility} value={visibility} />
        {visibility === 'PRIVATE' && (
          <PrivateShareLink
            onRegenerate={onRegenerateToken}
            regenerating={regenerating}
            shareToken={entry.shareToken}
            slug={entry.slug}
          />
        )}
        <Field
          hint={
            <span className={`block text-xs ${leaks ? 'text-red-600' : 'text-muted'}`}>
              {leaks
                ? 'This looks like it contains the client name. Use sector and product type.'
                : 'Sector and product type, never the client name. e.g. School video platform'}
            </span>
          }
          label="Anonymous name"
          onChange={setAnonymousName}
          value={anonymousName}
        />
        <Field label="Tagline" onChange={setTagline} value={tagline} />
        <div className="grid gap-4 md:grid-cols-2">
          <ColorField label="Accent colour" onChange={setAccentColor} value={accentColor} />
          <ColorField label="Hero background" onChange={setHeroBg} value={heroBg} />
        </div>
        <div className="space-y-1.5">
          <span className="text-sm font-medium text-[#353530]">Read next (up to 2)</span>
          <MultiSelectPopover
            onChange={(values) => set('next', values.slice(0, 2))}
            options={nextOptions.filter((option) => option.value !== entry.id)}
            placeholder="Choose portfolio entries"
            searchable
            selectedValues={draft.next ?? []}
            triggerLabel={
              (draft.next ?? [])
                .map((value) => nextOptions.find((option) => option.value === value)?.label)
                .filter(Boolean)
                .join(', ') || undefined
            }
          />
        </div>
      </SectionCard>

      <CaseStudyStorySections draft={draft} set={set} />
      <CaseStudyDesignQuote draft={draft} set={set} />
      <CaseStudyMedia assets={entry.assets} disabled={saving} handlers={media} />

      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="flex justify-end">
        <button
          data-manage="portfolio"
          className="rounded-lg bg-[#252521] px-5 py-2.5 text-sm font-medium text-white disabled:opacity-50"
          disabled={saving}
          type="submit"
        >
          {saving ? 'Saving…' : 'Save case study'}
        </button>
      </div>
    </form>
  )
}
