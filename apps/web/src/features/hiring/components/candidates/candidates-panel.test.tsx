// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({ role: 'HR', navigate: vi.fn() }))

vi.mock('react-router', () => ({ useNavigate: () => state.navigate }))
vi.mock('@/shared/lib/auth', () => ({
  useAuthStore: (selector: (value: { user: { role: string } }) => unknown) =>
    selector({ user: { role: state.role } }),
}))
vi.mock('../../api', () => ({
  useCandidates: () => ({ data: [], isLoading: false }),
  useDeleteCandidate: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateCandidate: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useJobOpenings: () => ({ data: [] }),
  usePositions: () => ({ data: [] }),
}))
vi.mock('../careers-email/careers-email-import-list', () => ({
  CareersEmailImportList: ({
    onBack,
    onOpenCandidate,
  }: {
    onBack: () => void
    onOpenCandidate: (id: string) => void
  }) => (
    <div data-email-import>
      <button onClick={onBack}>Back</button>
      <button onClick={() => onOpenCandidate('candidate-9')}>Open imported</button>
    </div>
  ),
}))
vi.mock('./candidates-list-table', () => ({ CandidatesListTable: () => <div /> }))
vi.mock('./candidate-kanban', () => ({ CandidateKanban: () => <div /> }))
vi.mock('../hiring-filter-popover', () => ({ HiringFilterPopover: () => <div /> }))
vi.mock('../hiring-sort-popover', () => ({ HiringSortPopover: () => <div /> }))
vi.mock('./candidate-form-drawer', () => ({ CandidateFormDrawer: () => <div /> }))
vi.mock('./candidate-context-menu', () => ({ CandidateContextMenu: () => <div /> }))
vi.mock('../interviews/assign-interviewers-modal', () => ({
  AssignInterviewersModal: () => <div />,
}))
vi.mock('@/shared/components/checklist', () => ({ ConfirmModal: () => <div /> }))

import { CandidatesPanel } from './candidates-panel'

globalThis.IS_REACT_ACT_ENVIRONMENT = true
const roots: Root[] = []

beforeEach(() => {
  state.role = 'HR'
  state.navigate.mockReset()
})

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
})

describe('CandidatesPanel careers email import', () => {
  it('lets HR open the importer and navigate to the created candidate', () => {
    const container = renderPanel()

    act(() => button(container, 'Import from Email').click())
    expect(container.querySelector('[data-email-import]')).not.toBeNull()

    act(() => button(container, 'Open imported').click())
    expect(state.navigate).toHaveBeenCalledWith('/hiring/candidates/candidate-9')

    act(() => button(container, 'Back').click())
    expect(container.querySelector('[data-email-import]')).toBeNull()
  })

  it('does not expose the importer to non-manager roles', () => {
    state.role = 'BUILDER'
    const container = renderPanel()

    expect(container.textContent).not.toContain('Import from Email')
  })
})

function renderPanel() {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  act(() => root.render(<CandidatesPanel />))
  return container
}

function button(container: HTMLElement, label: string) {
  const found = [...container.querySelectorAll('button')].find(
    (candidate) => candidate.textContent?.trim() === label,
  )
  expect(found).toBeInstanceOf(HTMLButtonElement)
  return found as HTMLButtonElement
}
