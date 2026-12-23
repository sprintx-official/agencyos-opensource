// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { PortfolioAsset, PortfolioEntryDetail } from '@agencyos/types'
import { PortfolioAssets } from './components/portfolio-assets'
import { PortfolioList } from './components/portfolio-list'
import { PortfolioEditorForm } from './components/portfolio-editor-form'

const roots: Root[] = []

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
})

function render(node: React.ReactNode) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  act(() => root.render(<MemoryRouter>{node}</MemoryRouter>))
  return container
}

const entry: PortfolioEntryDetail = {
  id: '11111111-1111-4111-8111-111111111111',
  title: 'Northstar HQ',
  slug: 'northstar-hq',
  summary: 'A concise summary',
  challenge: 'A hard challenge',
  solution: 'A focused solution',
  outcomes: 'A measurable outcome',
  narrative: 'Additional context',
  visibility: 'ANONYMOUS',
  anonymousName: '',
  tagline: '',
  accentColor: null,
  heroBg: null,
  caseStudy: null,
  shareToken: 'token',
  upworkPortfolioUrl: 'https://www.upwork.com/freelancers/example?p=123',
  fiverrPortfolioUrl: 'https://www.fiverr.com/users/example/portfolio',
  liveUrl: null,
  appStoreUrl: null,
  playStoreUrl: null,
  status: 'DRAFT',
  displayOrder: 0,
  featured: false,
  scheduledAt: null,
  publishedAt: null,
  updatedAt: '2026-08-27T00:00:00.000Z',
  contentUpdatedAt: '2026-08-27T00:00:00.000Z',
  createdAt: '2026-08-27T00:00:00.000Z',
  account: null,
  project: null,
  terms: [],
  assets: [],
  claims: [],
  caseStudyOutdated: true,
}

const migratedAssets: PortfolioAsset[] = [
  {
    id: '22222222-2222-4222-8222-222222222222',
    role: 'COVER_IMAGE',
    fileName: 'alignWith-right.png',
    fileSize: 145_321,
    mimeType: 'image/png',
    url: 'https://assets.example.test/alignWith-right.png',
    altText: 'Alignwithme dashboard',
    position: 0,
    uploadedAt: '2026-08-27T00:00:00.000Z',
    syncedContentAt: null,
  },
  {
    id: '33333333-3333-4333-8333-333333333333',
    role: 'CASE_STUDY',
    fileName: 'Alignwithme.pdf',
    fileSize: 2_048_000,
    mimeType: 'application/pdf',
    url: 'https://assets.example.test/Alignwithme.pdf',
    altText: null,
    position: 0,
    uploadedAt: '2026-08-27T00:00:00.000Z',
    syncedContentAt: '2026-08-27T00:00:00.000Z',
  },
]

describe('portfolio workspace', () => {
  it('shows lifecycle and attachment readiness in the list', () => {
    const container = render(<PortfolioList entries={[entry]} />)

    expect(container.textContent).toContain('Northstar HQ')
    expect(container.textContent).toContain('Draft')
    expect(container.textContent).toContain('Case study needs refresh')
  })

  it('moves an entry to the top from the right-click menu', () => {
    const second = { ...entry, id: '44444444-4444-4444-8444-444444444444', title: 'Northwind' }
    const onReorder = vi.fn()
    const container = render(
      <PortfolioList canReorder entries={[entry, second]} onReorder={onReorder} />,
    )
    const rows = container.querySelectorAll('[data-rfd-draggable-id]')
    act(() => {
      rows[1].dispatchEvent(
        new MouseEvent('contextmenu', { bubbles: true, clientX: 10, clientY: 10 }),
      )
    })
    const moveTop = [...document.querySelectorAll('[role="menuitem"]')].find(
      (item) => item.textContent === 'Move to top',
    ) as HTMLButtonElement
    act(() => moveTop.click())

    expect(onReorder).toHaveBeenCalledWith([second, entry])
  })

  it('toggles featured and blocks reordering while filtered', () => {
    const onToggleFeatured = vi.fn()
    const container = render(
      <PortfolioList
        entries={[{ ...entry, featured: true }]}
        onToggleFeatured={onToggleFeatured}
      />,
    )
    act(() =>
      (container.querySelector('[aria-label="Remove from featured"]') as HTMLButtonElement).click(),
    )
    expect(onToggleFeatured).toHaveBeenCalledWith(expect.objectContaining({ featured: true }))

    const row = container.querySelector('[data-rfd-draggable-id]')!
    act(() => {
      row.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true }))
    })
    expect(document.body.textContent).toContain('Clear filters to reorder')
    expect(document.body.textContent).toContain('Mark case study current')
  })

  it('keeps canonical text before design attachments in the editor', () => {
    const container = render(
      <PortfolioEditorForm entry={entry} terms={[]} accounts={[]} projects={[]} onSave={vi.fn()} />,
    )

    const text = container.textContent ?? ''
    expect(text.indexOf('Challenge')).toBeLessThan(text.indexOf('Design attachments'))
    expect(text).toContain('Verified claims')
    expect(text).toContain('Case study needs refresh')
  })

  it('loads, edits, and clears platform links in the save payload', () => {
    const onSave = vi.fn()
    const container = render(
      <PortfolioEditorForm entry={entry} terms={[]} accounts={[]} projects={[]} onSave={onSave} />,
    )
    const upwork = container.querySelector<HTMLInputElement>('input[name="upworkPortfolioUrl"]')!
    const fiverr = container.querySelector<HTMLInputElement>('input[name="fiverrPortfolioUrl"]')!
    expect(upwork?.value).toBe('https://www.upwork.com/freelancers/example?p=123')
    expect(fiverr?.value).toBe('https://www.fiverr.com/users/example/portfolio')
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
    act(() => {
      setValue.call(upwork, 'https://www.upwork.com/freelancers/example?p=456')
      upwork.dispatchEvent(new Event('input', { bubbles: true }))
      setValue.call(fiverr, '')
      fiverr.dispatchEvent(new Event('input', { bubbles: true }))
    })
    act(() =>
      container
        .querySelector('form')!
        .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })),
    )
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        upworkPortfolioUrl: 'https://www.upwork.com/freelancers/example?p=456',
        fiverrPortfolioUrl: null,
      }),
    )
  })

  it('allows selecting attachments before a new portfolio is saved', () => {
    const onUpload = vi.fn()
    const container = render(
      <PortfolioEditorForm
        entry={{ ...entry, id: 'new' }}
        terms={[]}
        accounts={[]}
        projects={[]}
        onSave={vi.fn()}
        onUpload={onUpload}
      />,
    )
    const input = container.querySelector<HTMLInputElement>('#portfolio-asset-cover_image')!
    expect(input.disabled).toBe(false)
    const file = new File(['cover'], 'cover.png', { type: 'image/png' })
    Object.defineProperty(input, 'files', { value: [file], configurable: true })
    act(() => input.dispatchEvent(new Event('change', { bubbles: true })))
    expect(onUpload).toHaveBeenCalledWith('COVER_IMAGE', file)
  })

  it('renders a migrated image as a visible linked preview', () => {
    const container = render(
      <PortfolioAssets assets={migratedAssets} disabled={false} outdated={false} />,
    )

    const image = container.querySelector<HTMLImageElement>('img[alt="Alignwithme dashboard"]')
    const preview = container.querySelector<HTMLAnchorElement>(
      'a[aria-label="Preview Cover image"]',
    )

    expect(image?.src).toBe('https://assets.example.test/alignWith-right.png')
    expect(preview?.href).toBe('https://assets.example.test/alignWith-right.png')
  })

  it('offers open and download actions for a migrated case-study attachment', () => {
    const container = render(
      <PortfolioAssets assets={migratedAssets} disabled={false} outdated={false} />,
    )

    const open = container.querySelector<HTMLAnchorElement>('a[aria-label="Open Case study"]')
    const download = container.querySelector<HTMLAnchorElement>(
      'a[aria-label="Download Case study"]',
    )

    expect(open?.href).toBe('https://assets.example.test/Alignwithme.pdf')
    expect(open?.target).toBe('_blank')
    expect(download?.href).toBe('https://assets.example.test/Alignwithme.pdf')
    expect(download?.getAttribute('download')).toBe('Alignwithme.pdf')
  })
})
