import { SelectMenu } from '@/shared/components/select-menu'
import { DateInput } from '@/shared/components/date-time-picker/date-input'
import { ProjectSelect } from '@/shared/components/project-select'
import { useState, type FormEvent } from 'react'
import type {
  PortfolioAssetRole,
  PortfolioEntryDetail,
  PortfolioStatus,
  PortfolioTerm,
} from '@agencyos/types'
import type { NamedOption, PortfolioWriteInput } from '../api/portfolio-api'
import { PortfolioAssets } from './portfolio-assets'

function TextField({
  label,
  value,
  onChange,
  rows = 4,
  required = false,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  rows?: number
  required?: boolean
}) {
  return (
    <label className="block space-y-2">
      <span className="text-sm font-medium text-[#353530]">{label}</span>
      <textarea
        className="w-full resize-y rounded-lg border border-[#dcdcd6] bg-white px-3 py-2 text-sm outline-none focus:border-[#85857c]"
        onChange={(event) => onChange(event.target.value)}
        required={required}
        rows={rows}
        value={value}
      />
    </label>
  )
}

const STATUS_OPTIONS: Array<{ value: PortfolioStatus; label: string }> = [
  { value: 'DRAFT', label: 'Draft' },
  { value: 'SCHEDULED', label: 'Scheduled' },
  { value: 'PUBLISHED', label: 'Published' },
  { value: 'ARCHIVED', label: 'Archived' },
]

export function PortfolioEditorForm({
  entry,
  terms,
  accounts,
  projects,
  saving = false,
  onSave,
  onUpload,
  pendingFiles,
  onRemoveFile,
}: {
  entry: PortfolioEntryDetail
  terms: PortfolioTerm[]
  accounts: NamedOption[]
  projects: NamedOption[]
  saving?: boolean
  onSave: (input: PortfolioWriteInput) => void | Promise<void>
  onUpload?: (role: PortfolioAssetRole, file: File) => void
  pendingFiles?: Partial<Record<PortfolioAssetRole, File>>
  onRemoveFile?: (role: PortfolioAssetRole) => void
}) {
  const [form, setForm] = useState(() => ({
    upworkPortfolioUrl: entry.upworkPortfolioUrl ?? '',
    fiverrPortfolioUrl: entry.fiverrPortfolioUrl ?? '',
    liveUrl: entry.liveUrl ?? '',
    appStoreUrl: entry.appStoreUrl ?? '',
    playStoreUrl: entry.playStoreUrl ?? '',
    title: entry.title,
    slug: entry.slug,
    summary: entry.summary,
    challenge: entry.challenge,
    solution: entry.solution,
    outcomes: entry.outcomes,
    narrative: entry.narrative,
    status: entry.status,
    scheduledAt: entry.scheduledAt?.slice(0, 16) ?? '',
    accountId: entry.account?.id ?? '',
    projectId: entry.project?.id ?? '',
    termIds: entry.terms.map(({ id }) => id),
    claims: entry.claims.map(({ claim, evidenceNote }) => ({
      claim,
      evidenceNote: evidenceNote ?? '',
    })),
  }))
  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) =>
    setForm((current) => ({ ...current, [key]: value }))

  function submit(event: FormEvent) {
    event.preventDefault()
    void onSave({
      ...form,
      upworkPortfolioUrl: form.upworkPortfolioUrl.trim() || null,
      fiverrPortfolioUrl: form.fiverrPortfolioUrl.trim() || null,
      liveUrl: form.liveUrl.trim() || null,
      appStoreUrl: form.appStoreUrl.trim() || null,
      playStoreUrl: form.playStoreUrl.trim() || null,
      accountId: form.accountId || null,
      projectId: form.projectId || null,
      scheduledAt: form.scheduledAt ? new Date(form.scheduledAt).toISOString() : null,
      claims: form.claims
        .filter(({ claim }) => claim.trim())
        .map(({ claim, evidenceNote }) => ({
          claim: claim.trim(),
          evidenceNote: evidenceNote.trim() || undefined,
        })),
    })
  }

  const accountOptions = [
    { value: '', label: 'No account' },
    ...accounts.map((account) => ({ value: account.id, label: account.name })),
  ]
  const visibleProjects = form.accountId
    ? projects.filter((project) => !project.accountId || project.accountId === form.accountId)
    : projects

  return (
    <form className="space-y-6" id="portfolio-form" data-manage-value="portfolio" onSubmit={submit}>
      <section className="space-y-4 rounded-xl border border-[#e5e5e1] bg-white p-5">
        <div>
          <h2 className="font-semibold">Canonical portfolio story</h2>
          <p className="mt-1 text-sm text-muted">
            This text is the source for the website, MCP, and the designer.
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <label className="space-y-2 text-sm font-medium">
            Client-safe title
            <input
              className="mt-2 w-full rounded-lg border border-[#dcdcd6] px-3 py-2 font-normal"
              required
              value={form.title}
              onChange={(event) => set('title', event.target.value)}
            />
          </label>
          <label className="space-y-2 text-sm font-medium">
            Slug
            <input
              className="mt-2 w-full rounded-lg border border-[#dcdcd6] px-3 py-2 font-normal"
              pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
              required
              value={form.slug}
              onChange={(event) => set('slug', event.target.value)}
            />
          </label>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {(
            [
              ['upworkPortfolioUrl', 'Upwork portfolio link'],
              ['fiverrPortfolioUrl', 'Fiverr portfolio link'],
              ['liveUrl', 'Live site link'],
              ['appStoreUrl', 'App Store link'],
              ['playStoreUrl', 'Google Play link'],
            ] as const
          ).map(([name, label]) => (
            <label className="space-y-2 text-sm font-medium" key={name}>
              {label}
              <input
                className="mt-2 w-full rounded-lg border border-[#dcdcd6] px-3 py-2 font-normal"
                maxLength={2048}
                name={name}
                onChange={(event) => set(name, event.target.value)}
                pattern="[Hh][Tt][Tt][Pp][Ss]?://.+"
                placeholder="https://"
                type="url"
                value={form[name]}
              />
            </label>
          ))}
        </div>
        <TextField
          label="Short summary"
          onChange={(value) => set('summary', value)}
          required
          rows={3}
          value={form.summary}
        />
        <TextField
          label="Challenge"
          onChange={(value) => set('challenge', value)}
          required
          value={form.challenge}
        />
        <TextField
          label="Solution"
          onChange={(value) => set('solution', value)}
          required
          value={form.solution}
        />
        <TextField
          label="Outcomes"
          onChange={(value) => set('outcomes', value)}
          required
          value={form.outcomes}
        />
        <TextField
          label="Additional narrative"
          onChange={(value) => set('narrative', value)}
          rows={6}
          value={form.narrative}
        />
      </section>

      <section className="space-y-4 rounded-xl border border-[#e5e5e1] bg-white p-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-semibold">Verified claims</h2>
            <p className="mt-1 text-sm text-muted">
              Record only metrics and claims that can be supported.
            </p>
          </div>
          <button
            className="rounded-lg border px-3 py-2 text-sm"
            onClick={() => set('claims', [...form.claims, { claim: '', evidenceNote: '' }])}
            type="button"
          >
            Add claim
          </button>
        </div>
        {form.claims.length === 0 && (
          <p className="text-sm text-muted">No verified claims added.</p>
        )}
        {form.claims.map((claim, index) => (
          <div className="grid gap-3 rounded-lg bg-[#fafaf7] p-3 md:grid-cols-2" key={index}>
            <input
              aria-label={`Claim ${index + 1}`}
              className="rounded-lg border px-3 py-2 text-sm"
              placeholder="e.g. Reduced turnaround by 35%"
              value={claim.claim}
              onChange={(event) =>
                set(
                  'claims',
                  form.claims.map((item, itemIndex) =>
                    itemIndex === index ? { ...item, claim: event.target.value } : item,
                  ),
                )
              }
            />
            <div className="flex gap-2">
              <input
                aria-label={`Evidence ${index + 1}`}
                className="min-w-0 flex-1 rounded-lg border px-3 py-2 text-sm"
                placeholder="Evidence note"
                value={claim.evidenceNote}
                onChange={(event) =>
                  set(
                    'claims',
                    form.claims.map((item, itemIndex) =>
                      itemIndex === index ? { ...item, evidenceNote: event.target.value } : item,
                    ),
                  )
                }
              />
              <button
                className="text-sm text-red-600"
                onClick={() =>
                  set(
                    'claims',
                    form.claims.filter((_, itemIndex) => itemIndex !== index),
                  )
                }
                type="button"
              >
                Remove
              </button>
            </div>
          </div>
        ))}
      </section>

      <section className="space-y-5 rounded-xl border border-[#e5e5e1] bg-white p-5">
        <div>
          <h2 className="font-semibold">Relationships and classification</h2>
          <p className="mt-1 text-sm text-muted">
            Account and project links are optional internal context.
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <label className="text-sm font-medium">
            Account
            <SelectMenu
              value={form.accountId}
              options={accountOptions}
              onChange={(accountId) => {
                set('accountId', accountId)
                set('projectId', '')
              }}
              ariaLabel="Account"
              searchable
              className="mt-2 w-full"
            />
          </label>
          <label className="text-sm font-medium">
            Project
            <ProjectSelect
              projects={visibleProjects}
              value={form.projectId}
              onChange={(value) => set('projectId', value)}
              className="mt-2"
            />
          </label>
        </div>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {terms.map((term) => (
            <label
              className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm"
              key={term.id}
            >
              <input
                checked={form.termIds.includes(term.id)}
                onChange={() =>
                  set(
                    'termIds',
                    form.termIds.includes(term.id)
                      ? form.termIds.filter((id) => id !== term.id)
                      : [...form.termIds, term.id],
                  )
                }
                type="checkbox"
              />
              {term.name}
              <span className="ml-auto text-[10px] text-muted">{term.kind}</span>
            </label>
          ))}
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <label className="text-sm font-medium">
            Status
            <SelectMenu
              value={form.status}
              options={STATUS_OPTIONS}
              onChange={(status) => set('status', status)}
              ariaLabel="Status"
              className="mt-2 w-full"
            />
          </label>
          {form.status === 'SCHEDULED' && (
            <label className="text-sm font-medium">
              Publish at
              <DateInput
                className="mt-2 w-full rounded-lg border px-3 py-2 font-normal"
                required
                type="datetime-local"
                value={form.scheduledAt}
                onChange={(event) => set('scheduledAt', event.target.value)}
              />
            </label>
          )}
        </div>
        <p className="text-xs text-muted">
          Published is the single approval boundary for public and AI evidence access.
        </p>
      </section>

      <PortfolioAssets
        assets={entry.assets}
        disabled={saving}
        pendingFiles={pendingFiles}
        onRemoveFile={onRemoveFile}
        selectBeforeSave={entry.id === 'new'}
        onUpload={onUpload}
        outdated={entry.caseStudyOutdated}
      />
    </form>
  )
}
