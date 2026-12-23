// @vitest-environment jsdom

import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useAuthStore } from '@/shared/lib/auth'
import type { CandidateDTO } from '../../../types'

const mocks = vi.hoisted(() => ({
  mutateAsync: vi.fn(),
  toastError: vi.fn(),
}))

vi.mock('../../../api', () => ({
  useUpdateCandidate: () => ({ mutateAsync: mocks.mutateAsync }),
}))

vi.mock('sonner', () => ({
  toast: { error: mocks.toastError },
}))

import { CandidateDetailsTab } from './candidate-details-tab'

const candidate: CandidateDTO = {
  id: 'candidate-1',
  name: 'Alex Morgan',
  email: 'attiq@example.com',
  phone: '03001234567',
  city: 'Lahore',
  institute: 'FAST',
  educationLevel: 'BS Computer Science',
  graduationYear: 2025,
  currentPosition: 'Developer',
  currentCompany: 'Acme',
  experienceYears: 2,
  noticePeriod: '30 days',
  reasonToSwitch: null,
  currentSalary: 100000,
  expectedSalary: 150000,
  expectedSalaryPartTime: 80000,
  appliedJobOpeningId: null,
  appliedJobOpeningCode: null,
  appliedJobOpeningTitle: null,
  resumeFileName: 'resume.pdf',
  resumeUrl: 'https://files.example.com/resume.pdf',
  loomLink: null,
  hrRemarks: null,
  interviewerRemarks: null,
  status: 'NEW_APPLICANTS',
  createdById: 'user-1',
  createdByName: 'HR Manager',
  createdAt: '2026-08-01T00:00:00.000Z',
  updatedAt: '2026-08-01T00:00:00.000Z',
}

function renderDetails(isManager = true) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  act(() => root.render(<CandidateDetailsTab candidate={candidate} isManager={isManager} />))
  return {
    container,
    unmount: () => {
      act(() => root.unmount())
      container.remove()
    },
  }
}

function edit(container: HTMLElement, label: string) {
  const trigger = container.querySelector(`[aria-label="Edit ${label}"]`) as HTMLButtonElement
  act(() => trigger.click())
  return container.querySelector(`[aria-label="${label}"]`) as HTMLInputElement
}

function enterValue(input: HTMLInputElement, value: string) {
  act(() => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
    setter?.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

async function save(input: HTMLElement) {
  await act(async () => {
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    await Promise.resolve()
  })
}

beforeEach(() => {
  mocks.mutateAsync.mockReset().mockResolvedValue(candidate)
  mocks.toastError.mockReset()
})

afterEach(() => {
  useAuthStore.setState({ user: null })
  document.body.innerHTML = ''
})

describe('CandidateDetailsTab live editing', () => {
  it('patches only the changed candidate field', async () => {
    const view = renderDetails()
    const input = edit(view.container, 'City')
    enterValue(input, 'Karachi')

    await save(input)

    expect(mocks.mutateAsync).toHaveBeenCalledWith({
      id: candidate.id,
      body: { city: 'Karachi' },
    })
    view.unmount()
  })

  it('searches detailed degrees and persists the selected qualification', async () => {
    const view = renderDetails()
    const trigger = view.container.querySelector('[aria-label="Edit Degree"]') as HTMLButtonElement
    act(() => trigger.click())
    const degreeSelect = view.container.querySelector('[aria-label="Degree"]') as HTMLButtonElement
    act(() => degreeSelect.click())
    const search = view.container.querySelector('[aria-label="Degree search"]') as HTMLInputElement
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
      setter?.call(search, 'software engineering')
      search.dispatchEvent(new Event('input', { bubbles: true }))
    })
    const option = [...view.container.querySelectorAll('button')].find(
      (button) => button.textContent?.trim() === 'MS Software Engineering',
    )
    await act(async () => option?.click())

    expect(mocks.mutateAsync).toHaveBeenCalledWith({
      id: candidate.id,
      body: { educationLevel: 'MS Software Engineering' },
    })
    view.unmount()
  })

  it('validates email before sending a mutation', async () => {
    const view = renderDetails()
    const input = edit(view.container, 'Email')
    enterValue(input, 'invalid')

    await save(input)

    expect(view.container.querySelector('[role="alert"]')?.textContent).toBe('Enter a valid email')
    expect(mocks.mutateAsync).not.toHaveBeenCalled()
    view.unmount()
  })

  it.each([
    ['Year', '1949', 'Enter a year between 1950 and 2100'],
    ['Experience', '81', 'Enter between 0 and 80 years'],
  ])('enforces the API range for %s', async (label, value, message) => {
    const view = renderDetails()
    const input = edit(view.container, label)
    enterValue(input, value)

    await save(input)

    expect(view.container.querySelector('[role="alert"]')?.textContent).toBe(message)
    expect(mocks.mutateAsync).not.toHaveBeenCalled()
    view.unmount()
  })

  it('renders candidate details read-only for non-managers', () => {
    const employeeView = renderDetails(false)
    expect(employeeView.container.querySelector('[aria-label^="Edit "]')).toBeNull()
    expect(employeeView.container.textContent).toContain('Lahore')
    employeeView.unmount()

    const managerView = renderDetails(true)
    expect(managerView.container.querySelector('[aria-label="Edit City"]')).not.toBeNull()
    expect(managerView.container.querySelector('[aria-label="Edit Current salary"]')).not.toBeNull()
    managerView.unmount()
  })

  it('does not reveal or activate salary editors while finance is hidden', () => {
    useAuthStore.setState({ user: { hideFinance: true } as never })
    const view = renderDetails(true)

    expect(view.container.textContent).toContain('••••••')
    expect(view.container.querySelector('[aria-label="Edit Current salary"]')).toBeNull()
    expect(view.container.querySelector('[aria-label="Current salary"]')).toBeNull()
    view.unmount()
  })

  it('shows a Sonner error and preserves the attempted value after an API failure', async () => {
    mocks.mutateAsync.mockRejectedValue(new Error('Could not update candidate'))
    const view = renderDetails()
    const input = edit(view.container, 'City')
    enterValue(input, 'Karachi')

    await save(input)

    expect(mocks.toastError).toHaveBeenCalledWith('Could not update candidate')
    expect((view.container.querySelector('[aria-label="City"]') as HTMLInputElement).value).toBe(
      'Karachi',
    )
    view.unmount()
  })
})
