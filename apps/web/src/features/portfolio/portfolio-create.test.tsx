// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { PortfolioPage } from './index'

const mocks = vi.hoisted(() => ({ create: vi.fn(), update: vi.fn(), upload: vi.fn() }))
const savedEntry = {
  id: 'saved-portfolio',
  title: 'Portfolio',
  slug: 'portfolio',
  summary: 'Summary',
  challenge: 'Challenge',
  solution: 'Solution',
  outcomes: 'Outcomes',
  narrative: '',
  upworkPortfolioUrl: null,
  fiverrPortfolioUrl: null,
  liveUrl: null,
  appStoreUrl: null,
  playStoreUrl: null,
  status: 'DRAFT',
  scheduledAt: null,
  account: null,
  project: null,
  terms: [],
  assets: [],
  claims: [],
  caseStudyOutdated: false,
  updatedAt: '2026-09-26T00:00:00.000Z',
}
vi.mock('./hooks/use-portfolio', () => ({
  usePortfolioDetail: () => ({ data: savedEntry }),
  usePortfolioMetadata: () => ({
    terms: { data: [] },
    relations: { data: { accounts: [], projects: [] } },
  }),
  usePortfolioActions: () => ({
    create: { mutateAsync: mocks.create },
    update: { mutateAsync: mocks.update },
    upload: { mutateAsync: mocks.upload },
    publish: { mutate: vi.fn() },
    archive: { mutate: vi.fn() },
  }),
}))

let root: Root
let container: HTMLDivElement
beforeEach(() => {
  vi.resetAllMocks()
  mocks.create.mockResolvedValue(savedEntry)
  mocks.update.mockResolvedValue(savedEntry)
  mocks.upload.mockResolvedValue({ id: 'asset' })
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
  act(() =>
    root.render(
      <MemoryRouter initialEntries={['/portfolio/new']}>
        <Routes>
          <Route path="/portfolio/:id" element={<PortfolioPage />} />
        </Routes>
      </MemoryRouter>,
    ),
  )
  act(() => {
    const values = ['Portfolio', 'portfolio', 'Summary', 'Challenge', 'Solution', 'Outcomes']
    container
      .querySelectorAll<
        HTMLInputElement | HTMLTextAreaElement
      >('input[required], textarea[required]')
      .forEach((input, index) => {
        const prototype =
          input instanceof HTMLInputElement
            ? HTMLInputElement.prototype
            : HTMLTextAreaElement.prototype
        Object.getOwnPropertyDescriptor(prototype, 'value')!.set!.call(input, values[index])
        input.dispatchEvent(new Event('input', { bubbles: true }))
      })
  })
})
afterEach(() => {
  act(() => root.unmount())
  document.body.replaceChildren()
})

function selectFile(role: string, file: File) {
  const input = container.querySelector<HTMLInputElement>(`#portfolio-asset-${role}`)!
  expect(input.disabled).toBe(false)
  Object.defineProperty(input, 'files', { value: [file], configurable: true })
  act(() => input.dispatchEvent(new Event('change', { bubbles: true })))
}
async function save() {
  await act(async () => {
    container
      .querySelector('form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  })
}

it('queues files until save, then uploads them using the created portfolio ID', async () => {
  const file = new File(['cover'], 'cover.png', { type: 'image/png' })
  selectFile('cover_image', file)
  expect(mocks.upload).not.toHaveBeenCalled()
  expect(container.textContent).toContain('cover.png')
  await save()
  expect(mocks.create).toHaveBeenCalledTimes(1)
  expect(mocks.create).toHaveBeenCalledWith(
    expect.objectContaining({ title: 'Portfolio', slug: 'portfolio' }),
  )
  expect(mocks.upload).toHaveBeenCalledWith(
    expect.objectContaining({ id: 'saved-portfolio', role: 'COVER_IMAGE', file }),
  )
  expect(container.querySelector('h1')?.textContent).toBe('Portfolio')
})

it('retains failed uploads for retry without creating a duplicate portfolio', async () => {
  mocks.upload.mockRejectedValueOnce(new Error('Upload failed'))
  const file = new File(['case study'], 'case-study.pdf', { type: 'application/pdf' })
  selectFile('case_study', file)
  await save()
  expect(container.textContent).toContain('case-study.pdf')
  await save()
  expect(mocks.create).toHaveBeenCalledTimes(1)
  expect(mocks.upload).toHaveBeenCalledTimes(2)
  expect(container.textContent).not.toContain('Ready to upload')
})

it('does not upload or discard selected files if creation fails', async () => {
  mocks.create.mockRejectedValueOnce(new Error('Save failed'))
  selectFile('cover_image', new File(['cover'], 'cover.png', { type: 'image/png' }))
  await save()
  expect(mocks.upload).not.toHaveBeenCalled()
  expect(container.textContent).toContain('cover.png')
  expect(container.querySelector('h1')?.textContent).toBe('New portfolio')
})

it('lets a selected attachment be removed before saving', async () => {
  selectFile('cover_image', new File(['cover'], 'cover.png', { type: 'image/png' }))
  act(() =>
    container
      .querySelector<HTMLButtonElement>('button[aria-label="Remove selected Cover image"]')!
      .click(),
  )
  expect(container.textContent).not.toContain('cover.png')
  await save()
  expect(mocks.upload).not.toHaveBeenCalled()
})
