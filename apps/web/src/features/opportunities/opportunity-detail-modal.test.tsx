// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ get: vi.fn(), patch: vi.fn() }))

vi.mock('@/shared/lib/api', () => ({ api: { get: mocks.get, patch: mocks.patch } }))
vi.mock('./components/opportunity-detail', async () => {
  const { Modal } = await import('@/shared/components/modal')
  return {
    OpportunityDetail: ({
      opportunity,
      onClose,
      embedded,
    }: {
      opportunity: { title: string }
      onClose: () => void
      embedded?: boolean
    }) => {
      const content = (
        <section>
          <span>{opportunity.title}</span>
          <button onClick={onClose}>Close opportunity</button>
        </section>
      )
      return embedded ? (
        content
      ) : (
        <Modal open onClose={onClose}>
          {content}
        </Modal>
      )
    },
  }
})
vi.mock('./components/lost-reason-dialog', () => ({ LostReasonDialog: () => null }))

import OpportunityDetailModal from './opportunity-detail-modal'

const roots: Root[] = []
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

beforeEach(() => {
  vi.clearAllMocks()
  mocks.get.mockResolvedValue({
    data: { data: { id: 'opportunity-1', title: 'Route-owned opportunity' } },
  })
})

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
})

describe('OpportunityDetailModal', () => {
  it('loads the opportunity from the route and closes a direct URL to the workspace', async () => {
    const container = await renderModal(['/opportunities/opportunity-1'])

    expect(mocks.get).toHaveBeenCalledWith('/opportunities/opportunity-1')
    expect(document.body.textContent).toContain('Route-owned opportunity')

    await act(async () => document.body.querySelector<HTMLButtonElement>('button')?.click())

    expect(container.querySelector('[data-path]')?.getAttribute('data-path')).toBe('/opportunities')
  })

  it('uses browser history when opened over a background location', async () => {
    const container = await renderModal([
      '/opportunities',
      {
        pathname: '/opportunities/opportunity-1',
        state: { backgroundLocation: { pathname: '/opportunities' } },
      },
    ])

    await act(async () => document.body.querySelector<HTMLButtonElement>('button')?.click())

    expect(container.querySelector('[data-path]')?.getAttribute('data-path')).toBe('/opportunities')
  })

  it('keeps one dialog mounted while the opportunity loads', async () => {
    let resolveOpportunity!: (value: unknown) => void
    mocks.get.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveOpportunity = resolve
      }),
    )
    await renderModal(['/opportunities/opportunity-1'], false)
    const loadingDialog = document.body.querySelector<HTMLElement>('[role="dialog"]')

    expect(loadingDialog).not.toBeNull()

    await act(async () => {
      resolveOpportunity({
        data: { data: { id: 'opportunity-1', title: 'Route-owned opportunity' } },
      })
    })
    await act(async () => {
      await vi.waitFor(() => {
        if (!document.body.textContent?.includes('Route-owned opportunity')) {
          throw new Error('Opportunity detail is still loading')
        }
      })
    })

    const loadedDialogs = document.body.querySelectorAll('[role="dialog"]')
    expect(loadedDialogs).toHaveLength(1)
    expect(loadedDialogs[0]).toBe(loadingDialog)
  })
})

function LocationProbe() {
  const location = useLocation()
  return <div data-path={location.pathname} />
}

async function renderModal(
  initialEntries: Array<string | Record<string, unknown>>,
  waitForLoaded = true,
) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })

  await act(async () => {
    root.render(
      <QueryClientProvider client={client}>
        <MemoryRouter
          initialEntries={initialEntries as never[]}
          initialIndex={initialEntries.length - 1}
        >
          <Routes>
            <Route path="/opportunities" element={<LocationProbe />} />
            <Route
              path="/opportunities/:opportunityId"
              element={
                <>
                  <LocationProbe />
                  <OpportunityDetailModal />
                </>
              }
            />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    )
  })
  if (waitForLoaded) {
    await act(async () => {
      await vi.waitFor(() => {
        if (!document.body.querySelector('button')) {
          throw new Error('Opportunity detail is still loading')
        }
      })
    })
  }

  return container
}
