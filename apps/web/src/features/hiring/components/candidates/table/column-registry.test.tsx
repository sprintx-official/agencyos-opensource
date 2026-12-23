// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { flexRender, type CellContext } from '@tanstack/react-table'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { FINANCE_MASK } from '@/shared/components/money'
import { useAuthStore } from '@/shared/lib/auth'
import type { CandidateDTO, JobOpeningDTO } from '../../../types'
import { CANDIDATE_COLUMN_DEFAULT_ORDER } from './column-types'
import { buildCandidateColumns, type BuildCandidateColumnsCtx } from './column-registry'

function candidate(overrides: Partial<CandidateDTO> = {}): CandidateDTO {
  return {
    id: 'candidate-1',
    name: 'Ali Kerr',
    email: 'ali@example.com',
    phone: '03001234567',
    city: 'Lahore',
    institute: 'FAST',
    educationLevel: 'BACHELOR',
    graduationYear: 2024,
    currentPosition: 'Engineer',
    currentCompany: 'Acme',
    experienceYears: 3,
    noticePeriod: '30 days',
    reasonToSwitch: 'Growth',
    currentSalary: 100000,
    expectedSalary: 150000,
    expectedSalaryPartTime: 80000,
    appliedJobOpeningId: 'opening-1',
    appliedJobOpeningCode: 'JO-2026-001',
    appliedJobOpeningTitle: 'Frontend Engineer',
    resumeFileName: 'ali.pdf',
    resumeUrl: 'https://example.com/ali.pdf',
    applicationMessage: 'Please consider my application.',
    applicationEmailSubject: 'Application for Frontend Engineer',
    applicationEmailReceivedAt: '2026-01-01T09:00:00.000Z',
    loomLink: 'https://loom.com/share/demo',
    hrRemarks: 'Strong profile',
    interviewerRemarks: 'Good fundamentals',
    status: 'SCREENED',
    createdById: 'user-1',
    createdByName: 'HR User',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-02T00:00:00.000Z',
    ...overrides,
  }
}

function opening(): JobOpeningDTO {
  return {
    id: 'opening-1',
    jobCode: 'JO-2026-001',
    positionId: 'position-1',
    positionTitle: 'Frontend Engineer',
    department: null,
    location: null,
    quantity: 1,
    deadline: null,
    description: null,
    requirements: null,
    salaryRange: null,
    status: 'ACTIVE',
    candidatesCount: 1,
    createdById: 'user-1',
    createdByName: 'HR User',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  }
}

function buildCtx(overrides: Partial<BuildCandidateColumnsCtx> = {}): BuildCandidateColumnsCtx {
  return {
    canManage: true,
    onFieldUpdate: vi.fn().mockResolvedValue(undefined),
    onOpen: vi.fn(),
    onEdit: vi.fn(),
    onDelete: vi.fn(),
    getJobOpenings: () => [opening()],
    ...overrides,
  }
}

function renderCell(columnId: string, row: CandidateDTO, ctx: BuildCandidateColumnsCtx) {
  const column = buildCandidateColumns(ctx).find((item) => item.id === columnId)
  if (!column?.cell) throw new Error(`Missing cell ${columnId}`)
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  const cellContext = { row: { original: row } } as CellContext<CandidateDTO, unknown>
  act(() => root.render(flexRender(column.cell, cellContext)))
  return { container, unmount: () => act(() => root.unmount()) }
}

afterEach(() => {
  document.body.innerHTML = ''
  useAuthStore.setState({ user: null })
})

describe('candidate column registry', () => {
  it('registers the complete candidate record with focused defaults', () => {
    const columns = buildCandidateColumns(buildCtx())

    expect(columns.map((column) => column.id)).toEqual(CANDIDATE_COLUMN_DEFAULT_ORDER)
    expect(
      columns.filter((column) => column.meta?.defaultVisible).map((column) => column.id),
    ).toEqual([
      'name',
      'status',
      'jobOpening',
      'experienceYears',
      'currentPosition',
      'currentCompany',
      'city',
      'noticePeriod',
      'actions',
    ])
    expect(columns.find((column) => column.id === 'name')?.meta?.sortKey).toBe('name')
    expect(columns.find((column) => column.id === 'experienceYears')?.meta?.sortKey).toBe(
      'experienceYears',
    )
    expect(columns.find((column) => column.id === 'createdAt')?.meta?.sortKey).toBe('createdAt')
  })

  it('saves a cleared optional text field as null', async () => {
    const onFieldUpdate = vi.fn().mockResolvedValue(undefined)
    const { container, unmount } = renderCell('city', candidate(), buildCtx({ onFieldUpdate }))
    const button = container.querySelector('button') as HTMLButtonElement
    act(() => button.click())
    const input = container.querySelector('input') as HTMLInputElement

    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
      setter?.call(input, '')
      input.dispatchEvent(new Event('input', { bubbles: true }))
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    })

    expect(onFieldUpdate).toHaveBeenCalledWith('candidate-1', { city: null })
    unmount()
  })

  it('saves status changes with the candidate update payload', async () => {
    const onFieldUpdate = vi.fn().mockResolvedValue(undefined)
    const { container, unmount } = renderCell('status', candidate(), buildCtx({ onFieldUpdate }))
    act(() => (container.querySelector('button') as HTMLButtonElement).click())
    const hired = [...document.body.querySelectorAll('button')].find(
      (button) => button.textContent?.trim() === 'Hired',
    )

    await act(async () => (hired as HTMLButtonElement).click())

    expect(onFieldUpdate).toHaveBeenCalledWith('candidate-1', { status: 'HIRED' })
    unmount()
  })

  it('saves job opening changes with the candidate update payload', async () => {
    const onFieldUpdate = vi.fn().mockResolvedValue(undefined)
    const otherOpening = { ...opening(), id: 'opening-2', jobCode: 'JO-2026-002' }
    const ctx = buildCtx({ onFieldUpdate, getJobOpenings: () => [opening(), otherOpening] })
    const { container, unmount } = renderCell('jobOpening', candidate(), ctx)
    act(() => (container.querySelector('button') as HTMLButtonElement).click())
    const option = [...document.body.querySelectorAll('button')].find((button) =>
      button.textContent?.includes('JO-2026-002'),
    )

    await act(async () => (option as HTMLButtonElement).click())

    expect(onFieldUpdate).toHaveBeenCalledWith('candidate-1', {
      appliedJobOpeningId: 'opening-2',
    })
    unmount()
  })

  it('opens long text editing in an anchored popover', () => {
    const { container, unmount } = renderCell('hrRemarks', candidate(), buildCtx())

    act(() => (container.querySelector('button') as HTMLButtonElement).click())

    expect(document.body.querySelector('[data-candidate-text-popover]')).not.toBeNull()
    unmount()
  })

  it('renders read-only cells for non-managers', () => {
    const { container, unmount } = renderCell('status', candidate(), buildCtx({ canManage: false }))

    expect(container.querySelector('button')).toBeNull()
    expect(container.textContent).toContain('Screened')
    unmount()
  })

  it('masks salary values when finance is hidden', () => {
    useAuthStore.setState({ user: { hideFinance: true } as never })
    const { container, unmount } = renderCell('currentSalary', candidate(), buildCtx())

    expect(container.textContent).toContain(FINANCE_MASK)
    expect(container.textContent).not.toContain('100,000')
    unmount()
  })
})
