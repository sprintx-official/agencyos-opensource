// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { PortfolioAsset, PortfolioEntryDetail } from '@agencyos/types'
import { CaseStudyEditor } from './components/case-study/case-study-editor'
import { nameLeaks } from './components/case-study/case-study-helpers'

const toastMocks = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }))
vi.mock('sonner', () => ({ toast: toastMocks }))

const roots: Root[] = []

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
  vi.clearAllMocks()
})

function asset(id: string, role: PortfolioAsset['role'], position: number): PortfolioAsset {
  return {
    id,
    role,
    fileName: `${id}.webp`,
    fileSize: 100,
    mimeType: 'image/webp',
    url: `https://assets.example.test/${id}.webp`,
    altText: `Alt ${id}`,
    position,
    uploadedAt: '2026-10-01T00:00:00.000Z',
    syncedContentAt: null,
  }
}

const entry: PortfolioEntryDetail = {
  id: '11111111-1111-4111-8111-111111111111',
  title: 'Northwind',
  slug: 'northwind',
  summary: 'Summary',
  challenge: 'Challenge',
  solution: 'Solution',
  outcomes: 'Outcomes',
  narrative: '',
  visibility: 'ANONYMOUS',
  anonymousName: 'School video platform',
  tagline: 'A platform for schools.',
  accentColor: '#C2000A',
  heroBg: null,
  caseStudy: null,
  shareToken: 'abc123token',
  upworkPortfolioUrl: null,
  fiverrPortfolioUrl: null,
  liveUrl: null,
  appStoreUrl: null,
  playStoreUrl: null,
  status: 'PUBLISHED',
  displayOrder: 0,
  featured: false,
  scheduledAt: null,
  publishedAt: null,
  updatedAt: '2026-10-01T00:00:00.000Z',
  contentUpdatedAt: '2026-10-01T00:00:00.000Z',
  createdAt: '2026-10-01T00:00:00.000Z',
  account: null,
  project: null,
  terms: [],
  assets: [asset('g-a', 'GALLERY', 1), asset('g-b', 'GALLERY', 0), asset('hero', 'HERO_IMAGE', 0)],
  claims: [],
  caseStudyOutdated: false,
}

function setup(overrides: Partial<PortfolioEntryDetail> = {}) {
  const props = {
    onSave: vi.fn(),
    onRegenerateToken: vi.fn(),
    media: { onUpload: vi.fn(), onUpdateAlt: vi.fn(), onDelete: vi.fn(), onReorder: vi.fn() },
  }
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  act(() =>
    root.render(<CaseStudyEditor entry={{ ...entry, ...overrides }} nextOptions={[]} {...props} />),
  )
  return { container, ...props }
}

function type(element: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const prototype =
    element instanceof HTMLInputElement ? HTMLInputElement.prototype : HTMLTextAreaElement.prototype
  act(() => {
    Object.getOwnPropertyDescriptor(prototype, 'value')!.set!.call(element, value)
    element.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

function click(container: HTMLElement, selector: string) {
  act(() => container.querySelector<HTMLButtonElement>(selector)!.click())
}

function field(container: HTMLElement, label: string) {
  return container.querySelector<HTMLInputElement | HTMLTextAreaElement>(`[aria-label="${label}"]`)!
}

function submit(container: HTMLElement) {
  act(() =>
    container
      .querySelector('form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })),
  )
}

describe('case study editor', () => {
  it('renders the sections and saves the structured case study', () => {
    const { container, onSave } = setup()
    expect(container.textContent).toContain('Problem statement')
    expect(container.textContent).toContain('Case-study images')
    type(field(container, 'Sector'), 'Education')
    type(field(container, 'Intro'), 'A two-part platform.')
    click(container, '[aria-label="Add Problems"]')
    type(field(container, 'Problems 1 title'), 'Scalability')
    type(field(container, 'Problems 1 body'), 'One videographer could not cover many schools.')
    submit(container)
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        visibility: 'ANONYMOUS',
        anonymousName: 'School video platform',
        accentColor: '#C2000A',
        heroBg: null,
        caseStudy: expect.objectContaining({
          sector: 'Education',
          about: { intro: 'A two-part platform.', parts: [] },
          problem: [
            { title: 'Scalability', body: 'One videographer could not cover many schools.' },
          ],
        }),
      }),
    )
  })

  it('adds, reorders, and removes repeatable list rows', () => {
    const { container, onSave } = setup()
    click(container, '[aria-label="Add Services"]')
    click(container, '[aria-label="Add Services"]')
    type(field(container, 'Services 1'), 'Mobile app')
    type(field(container, 'Services 2'), 'AI assistant')
    click(container, '[aria-label="Move Services 2 up"]')
    expect((field(container, 'Services 1') as HTMLInputElement).value).toBe('AI assistant')
    click(container, '[aria-label="Remove Services 2"]')
    expect(container.querySelectorAll('[data-testid="Services-row"]')).toHaveLength(1)
    submit(container)
    expect(onSave.mock.calls[0][0].caseStudy.services).toEqual(['AI assistant'])
  })

  it('blocks saving when a list row is incomplete', () => {
    const { container, onSave } = setup()
    click(container, '[aria-label="Add Problems"]')
    submit(container)
    expect(onSave).not.toHaveBeenCalled()
    expect(toastMocks.error).toHaveBeenCalled()
  })

  it('requires alt text before uploading a gallery image', () => {
    const { container, media } = setup()
    const input = container.querySelector<HTMLInputElement>('#case-study-asset-gallery')!
    const file = new File(['img'], 'shot.webp', { type: 'image/webp' })
    Object.defineProperty(input, 'files', { value: [file], configurable: true })
    act(() => input.dispatchEvent(new Event('change', { bubbles: true })))
    expect(media.onUpload).not.toHaveBeenCalled()
    expect(toastMocks.error).toHaveBeenCalledWith('Add alt text before uploading')

    type(field(container, 'Add gallery image new alt text'), 'The app home screen')
    Object.defineProperty(input, 'files', { value: [file], configurable: true })
    act(() => input.dispatchEvent(new Event('change', { bubbles: true })))
    expect(media.onUpload).toHaveBeenCalledWith('GALLERY', file, 'The app home screen')
  })

  it('shows gallery by position and sends the full ordered ids on reorder', () => {
    const { container, media } = setup()
    const rows = container.querySelectorAll('[data-testid="gallery-row"] img')
    expect(rows[0].getAttribute('alt')).toBe('Alt g-b')
    click(container, '[aria-label="Move gallery 1 down"]')
    expect(media.onReorder).toHaveBeenCalledWith(['g-a', 'g-b'])
  })

  it('shows the private share path and regenerates after confirmation', () => {
    const { container, onRegenerateToken } = setup({ visibility: 'PRIVATE' })
    expect(container.querySelector('[data-testid="share-path"]')?.textContent).toBe(
      '/work/northwind-abc123token',
    )
    const regenerate = [...container.querySelectorAll('button')].find(
      (button) => button.textContent === 'Regenerate link',
    )!
    act(() => regenerate.click())
    expect(onRegenerateToken).not.toHaveBeenCalled()
    act(() => regenerate.click())
    expect(onRegenerateToken).toHaveBeenCalledTimes(1)
  })

  it('hides the share path for public entries and switches visibility', () => {
    const { container, onSave } = setup()
    expect(container.querySelector('[data-testid="share-path"]')).toBeNull()
    const publicOption = [...container.querySelectorAll('[role="radio"]')].find(
      (button) => button.textContent === 'Public',
    ) as HTMLButtonElement
    act(() => publicOption.click())
    submit(container)
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ visibility: 'PUBLIC' }))
  })

  it('flags an anonymous name that contains the client name', () => {
    expect(nameLeaks('Northwind school app', 'Northwind')).toBe(true)
    expect(nameLeaks('School video platform', 'Northwind')).toBe(false)
    const { container } = setup({ anonymousName: 'Northwind for schools' })
    expect(container.textContent).toContain('looks like it contains the client name')
  })
})
