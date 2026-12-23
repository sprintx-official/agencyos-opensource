// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it, vi } from 'vitest'
import type { CandidateDTO } from './types'

const mocks = vi.hoisted(() => ({
  patch: vi.fn(),
}))

vi.mock('@/shared/lib/api', () => ({
  api: { patch: mocks.patch },
}))

import { useUpdateCandidate } from './api'

const candidate: CandidateDTO = {
  id: 'candidate-1',
  name: 'Alex Morgan',
  email: 'attiq@example.com',
  phone: null,
  city: 'Lahore',
  institute: null,
  educationLevel: null,
  graduationYear: null,
  currentPosition: null,
  currentCompany: null,
  experienceYears: null,
  noticePeriod: null,
  reasonToSwitch: null,
  currentSalary: null,
  expectedSalary: null,
  expectedSalaryPartTime: null,
  appliedJobOpeningId: null,
  appliedJobOpeningCode: null,
  appliedJobOpeningTitle: null,
  resumeFileName: null,
  resumeUrl: null,
  loomLink: null,
  hrRemarks: null,
  interviewerRemarks: null,
  status: 'NEW_APPLICANTS',
  createdById: 'user-1',
  createdByName: null,
  createdAt: '2026-08-01T00:00:00.000Z',
  updatedAt: '2026-08-01T00:00:00.000Z',
}

describe('useUpdateCandidate', () => {
  it('writes the returned candidate into detail and list caches before reconciliation', async () => {
    const updated = { ...candidate, city: 'Karachi', updatedAt: '2026-08-27T00:00:00.000Z' }
    mocks.patch.mockResolvedValue({ data: { data: updated } })
    const queryClient = new QueryClient()
    queryClient.setQueryData(['hiring', 'candidate', candidate.id], candidate)
    queryClient.setQueryData(['hiring', 'candidates', ''], [candidate])
    queryClient.setQueryData(
      ['hiring', 'candidates', 'status=SCREENED'],
      [{ ...candidate, id: 'candidate-2' }],
    )

    let mutateAsync: ReturnType<typeof useUpdateCandidate>['mutateAsync'] | undefined
    function Harness() {
      const mutation = useUpdateCandidate()
      useEffect(() => {
        mutateAsync = mutation.mutateAsync
      }, [mutation.mutateAsync])
      return null
    }

    const container = document.createElement('div')
    const root = createRoot(container)
    act(() => {
      root.render(
        <QueryClientProvider client={queryClient}>
          <Harness />
        </QueryClientProvider>,
      )
    })

    await act(async () => {
      await mutateAsync?.({ id: candidate.id, body: { city: 'Karachi' } })
    })

    expect(queryClient.getQueryData(['hiring', 'candidate', candidate.id])).toEqual(updated)
    expect(queryClient.getQueryData(['hiring', 'candidates', ''])).toEqual([updated])
    expect(queryClient.getQueryData(['hiring', 'candidates', 'status=SCREENED'])).toEqual([
      { ...candidate, id: 'candidate-2' },
    ])

    act(() => root.unmount())
  })

  it('preserves newer field updates when requests resolve out of order', async () => {
    let resolveCity!: (value: { data: { data: CandidateDTO } }) => void
    let resolvePhone!: (value: { data: { data: CandidateDTO } }) => void
    const cityRequest = new Promise<{ data: { data: CandidateDTO } }>((resolve) => {
      resolveCity = resolve
    })
    const phoneRequest = new Promise<{ data: { data: CandidateDTO } }>((resolve) => {
      resolvePhone = resolve
    })
    mocks.patch.mockImplementationOnce(() => cityRequest).mockImplementationOnce(() => phoneRequest)

    const queryClient = new QueryClient()
    queryClient.setQueryData(['hiring', 'candidate', candidate.id], candidate)
    queryClient.setQueryData(['hiring', 'candidates', ''], [candidate])

    let mutateAsync: ReturnType<typeof useUpdateCandidate>['mutateAsync'] | undefined
    function Harness() {
      const mutation = useUpdateCandidate()
      useEffect(() => {
        mutateAsync = mutation.mutateAsync
      }, [mutation.mutateAsync])
      return null
    }

    const container = document.createElement('div')
    const root = createRoot(container)
    act(() => {
      root.render(
        <QueryClientProvider client={queryClient}>
          <Harness />
        </QueryClientProvider>,
      )
    })

    let cityMutation!: Promise<CandidateDTO>
    let phoneMutation!: Promise<CandidateDTO>
    act(() => {
      cityMutation = mutateAsync!({ id: candidate.id, body: { city: 'Karachi' } })
      phoneMutation = mutateAsync!({ id: candidate.id, body: { phone: '+92 300 1234567' } })
    })

    await act(async () => {
      resolvePhone({
        data: { data: { ...candidate, phone: '+92 300 1234567' } },
      })
      await phoneMutation
    })
    await act(async () => {
      resolveCity({
        data: { data: { ...candidate, city: 'Karachi' } },
      })
      await cityMutation
    })

    const expected = { ...candidate, city: 'Karachi', phone: '+92 300 1234567' }
    expect(queryClient.getQueryData(['hiring', 'candidate', candidate.id])).toEqual(expected)
    expect(queryClient.getQueryData(['hiring', 'candidates', ''])).toEqual([expected])

    act(() => root.unmount())
  })

  it('updates job-opening fields derived by the API response', async () => {
    const updated = {
      ...candidate,
      appliedJobOpeningId: 'opening-1',
      appliedJobOpeningCode: 'JOB-001',
      appliedJobOpeningTitle: 'MERN Stack Developer',
    }
    mocks.patch.mockResolvedValue({ data: { data: updated } })
    const queryClient = new QueryClient()
    queryClient.setQueryData(['hiring', 'candidate', candidate.id], candidate)

    let mutateAsync: ReturnType<typeof useUpdateCandidate>['mutateAsync'] | undefined
    function Harness() {
      const mutation = useUpdateCandidate()
      useEffect(() => {
        mutateAsync = mutation.mutateAsync
      }, [mutation.mutateAsync])
      return null
    }

    const container = document.createElement('div')
    const root = createRoot(container)
    act(() => {
      root.render(
        <QueryClientProvider client={queryClient}>
          <Harness />
        </QueryClientProvider>,
      )
    })

    await act(async () => {
      await mutateAsync?.({ id: candidate.id, body: { appliedJobOpeningId: 'opening-1' } })
    })

    expect(queryClient.getQueryData(['hiring', 'candidate', candidate.id])).toEqual(updated)
    act(() => root.unmount())
  })
})
