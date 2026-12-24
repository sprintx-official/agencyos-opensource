import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import type { PortfolioAssetRole, PortfolioEntryDetail } from '@agencyos/types'
import { PortfolioHome } from './components/portfolio-home'
import { PortfolioEditorForm } from './components/portfolio-editor-form'
import { CaseStudyTab } from './components/case-study/case-study-tab'
import {
  usePortfolioActions,
  usePortfolioDetail,
  usePortfolioMetadata,
} from './hooks/use-portfolio'
import type { PortfolioWriteInput } from './api/portfolio-api'

const emptyEntry: PortfolioEntryDetail = {
  id: 'new',
  upworkPortfolioUrl: null,
  fiverrPortfolioUrl: null,
  liveUrl: null,
  appStoreUrl: null,
  playStoreUrl: null,
  title: '',
  slug: '',
  summary: '',
  challenge: '',
  solution: '',
  outcomes: '',
  narrative: '',
  visibility: 'ANONYMOUS',
  anonymousName: '',
  tagline: '',
  accentColor: null,
  heroBg: null,
  caseStudy: null,
  shareToken: '',
  status: 'DRAFT',
  displayOrder: 0,
  featured: false,
  scheduledAt: null,
  publishedAt: null,
  updatedAt: '',
  contentUpdatedAt: '',
  createdAt: '',
  account: null,
  project: null,
  terms: [],
  assets: [],
  claims: [],
  caseStudyOutdated: false,
}

export function PortfolioPage() {
  const { id } = useParams()
  return id ? <PortfolioEditor id={id} /> : <PortfolioHome />
}

function PortfolioEditor({ id }: { id: string }) {
  const navigate = useNavigate()
  const detail = usePortfolioDetail(id)
  const metadata = usePortfolioMetadata()
  const actions = usePortfolioActions()
  const [pendingFiles, setPendingFiles] = useState<Partial<Record<PortfolioAssetRole, File>>>({})
  const [saving, setSaving] = useState(false)
  const [tab, setTab] = useState<'story' | 'case-study'>('story')
  const entry = id === 'new' ? emptyEntry : detail.data

  function removePendingFile(role: PortfolioAssetRole) {
    setPendingFiles((current) => {
      const next = { ...current }
      delete next[role]
      return next
    })
  }

  async function uploadFile(
    portfolioId: string,
    role: PortfolioAssetRole,
    file: File,
    title: string,
  ) {
    try {
      await actions.upload.mutateAsync({ id: portfolioId, role, file, altText: title })
      removePendingFile(role)
    } catch {
      // The mutation shows the error; keep the selected file available for retry.
    }
  }

  async function save(input: PortfolioWriteInput) {
    setSaving(true)
    try {
      const saved =
        id === 'new'
          ? await actions.create.mutateAsync(input)
          : await actions.update.mutateAsync({
              id,
              input: { ...input, expectedUpdatedAt: entry!.updatedAt },
            })
      await Promise.all(
        Object.entries(pendingFiles).map(([role, file]) =>
          uploadFile(saved.id, role as PortfolioAssetRole, file, input.title),
        ),
      )
      if (id === 'new') navigate(`/portfolio/${saved.id}`, { replace: true })
    } catch {
      // The mutation shows the error; leave the form and selected files intact.
    } finally {
      setSaving(false)
    }
  }

  function upload(role: PortfolioAssetRole, file: File) {
    setPendingFiles((current) => ({ ...current, [role]: file }))
    if (id !== 'new') void uploadFile(id, role, file, entry!.title)
  }

  if (!entry)
    return (
      <div className="mx-auto max-w-5xl p-5 text-sm text-muted md:p-8">
        {detail.isError ? 'Could not load portfolio entry.' : 'Loading portfolio entry…'}
      </div>
    )

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link className="text-sm text-muted hover:text-[#252521]" to="/portfolio">
            ← Portfolio
          </Link>
          <h1 className="mt-2 text-2xl font-semibold">
            {id === 'new' ? 'New portfolio' : entry.title}
          </h1>
        </div>
        {id !== 'new' && (
          <div className="flex gap-2">
            {entry.status !== 'PUBLISHED' && (
              <button
                data-manage="portfolio"
                className="rounded-lg border bg-white px-3 py-2 text-sm"
                onClick={() => actions.publish.mutate(id)}
              >
                Publish
              </button>
            )}
            {entry.status !== 'ARCHIVED' && (
              <button
                data-manage="portfolio"
                className="rounded-lg border bg-white px-3 py-2 text-sm text-red-600"
                onClick={() => actions.archive.mutate(id)}
              >
                Archive
              </button>
            )}
          </div>
        )}
      </header>

      {id !== 'new' && (
        <div className="flex gap-1 border-b border-[#e5e5e1]" role="tablist">
          {(
            [
              ['story', 'Story and attachments'],
              ['case-study', 'Case study'],
            ] as const
          ).map(([value, label]) => (
            <button
              aria-selected={tab === value}
              className={`-mb-px border-b-2 px-3 py-2 text-sm ${
                tab === value
                  ? 'border-[#252521] font-medium text-[#252521]'
                  : 'border-transparent text-muted hover:text-[#252521]'
              }`}
              key={value}
              onClick={() => setTab(value)}
              role="tab"
              type="button"
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {tab === 'case-study' && id !== 'new' ? (
        <CaseStudyTab entry={entry} />
      ) : (
        <>
          <PortfolioEditorForm
            key={`${entry.id}:${entry.updatedAt}`}
            accounts={metadata.relations.data?.accounts ?? []}
            entry={entry}
            onSave={save}
            onUpload={upload}
            pendingFiles={pendingFiles}
            onRemoveFile={removePendingFile}
            projects={metadata.relations.data?.projects ?? []}
            saving={saving}
            terms={metadata.terms.data ?? []}
          />

          <div className="flex justify-end">
            <button
              data-manage="portfolio"
              className="rounded-lg bg-[#252521] px-5 py-2.5 text-sm font-medium text-white disabled:opacity-50"
              disabled={saving}
              form="portfolio-form"
              type="submit"
            >
              {saving ? 'Saving…' : 'Save portfolio'}
            </button>
          </div>
        </>
      )}
    </div>
  )
}
