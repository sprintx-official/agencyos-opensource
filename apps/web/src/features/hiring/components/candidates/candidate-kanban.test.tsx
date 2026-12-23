// @vitest-environment jsdom

import { renderToStaticMarkup } from 'react-dom/server'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'

type DroppableProvided = {
  innerRef: (element: HTMLElement | null) => void
  droppableProps: Record<string, unknown>
  placeholder: null
}

type DraggableProvided = {
  innerRef: (element: HTMLElement | null) => void
  draggableProps: Record<string, unknown>
  dragHandleProps: Record<string, unknown>
}

vi.mock('@hello-pangea/dnd', () => ({
  DragDropContext: ({ children }: { children: ReactNode }) => children,
  Droppable: ({
    children,
  }: {
    children: (provided: DroppableProvided, snapshot: { isDraggingOver: boolean }) => ReactNode
  }) =>
    children(
      { innerRef: () => {}, droppableProps: {}, placeholder: null },
      { isDraggingOver: false },
    ),
  Draggable: ({
    children,
  }: {
    children: (provided: DraggableProvided, snapshot: { isDragging: boolean }) => ReactNode
  }) =>
    children(
      { innerRef: () => {}, draggableProps: {}, dragHandleProps: {} },
      { isDragging: false },
    ),
}))

vi.mock('../../api', () => ({
  useUpdateCandidateStatus: () => ({ mutate: vi.fn() }),
}))

import { CandidateKanban } from './candidate-kanban'

describe('CandidateKanban salary display', () => {
  it('shows current and expected salary without a dollar sign', () => {
    const html = renderToStaticMarkup(
      <CandidateKanban
        candidates={[
          {
            id: 'candidate-1',
            name: 'Hafiz Haroon Nawaz',
            email: null,
            phone: null,
            city: 'Lahore',
            institute: 'FAST',
            educationLevel: 'BS Computer Science',
            graduationYear: 2026,
            currentPosition: null,
            currentCompany: null,
            experienceYears: 0,
            noticePeriod: null,
            reasonToSwitch: null,
            currentSalary: 100000,
            expectedSalary: 150000,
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
            createdAt: '2026-08-05T00:00:00.000Z',
            updatedAt: '2026-08-05T00:00:00.000Z',
          },
        ]}
        onOpen={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        onContextMenu={() => {}}
        readOnly
      />,
    )

    expect(html).toContain('Current Salary:</span> 100,000')
    expect(html).toContain('Expected Salary:</span> 150,000')
    expect(html).not.toContain('$100,000')
    expect(html).not.toContain('$150,000')
  })
})
