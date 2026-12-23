import { useEffect, useMemo, useRef } from 'react'
import { DataTable } from '@/shared/components/list-kit'
import type { CandidateDTO, JobOpeningDTO } from '../../types'
import { CandidateContextMenu } from './candidate-context-menu'
import { buildCandidateColumns } from './table/column-registry'
import {
  CANDIDATE_COLUMN_DEFAULT_ORDER,
  type CandidateFieldUpdate,
  type CandidateSort,
  type CandidateSortField,
} from './table/column-types'

interface Props {
  candidates: CandidateDTO[]
  jobOpenings: JobOpeningDTO[]
  isLoading: boolean
  canManage: boolean
  sort: CandidateSort
  onSortChange: (sort: CandidateSort) => void
  onFieldUpdate: CandidateFieldUpdate
  onOpen: (candidate: CandidateDTO) => void
  onEdit: (candidate: CandidateDTO) => void
  onDelete: (candidate: CandidateDTO) => void
  onAssign: (candidate: CandidateDTO) => void
}

export function CandidatesListTable({
  candidates,
  jobOpenings,
  isLoading,
  canManage,
  sort,
  onSortChange,
  onFieldUpdate,
  onOpen,
  onEdit,
  onDelete,
  onAssign,
}: Props) {
  const liveRef = useRef({ jobOpenings, onFieldUpdate, onOpen, onEdit, onDelete })

  useEffect(() => {
    liveRef.current = { jobOpenings, onFieldUpdate, onOpen, onEdit, onDelete }
  })

  const columns = useMemo(
    () =>
      buildCandidateColumns({
        canManage,
        onFieldUpdate: (id, body) => liveRef.current.onFieldUpdate(id, body),
        onOpen: (candidate) => liveRef.current.onOpen(candidate),
        onEdit: (candidate) => liveRef.current.onEdit(candidate),
        onDelete: (candidate) => liveRef.current.onDelete(candidate),
        getJobOpenings: () => liveRef.current.jobOpenings,
      }),
    [canManage],
  )

  function handleSort(key: string) {
    const by = key as CandidateSortField
    onSortChange({
      by,
      order: sort.by === by && sort.order === 'asc' ? 'desc' : 'asc',
    })
  }

  return (
    <DataTable<CandidateDTO>
      data={candidates}
      columns={columns}
      getRowId={(candidate) => candidate.id}
      isLoading={isLoading}
      emptyMessage="No candidates found"
      emptySubMessage="Adjust your filters or add a candidate."
      columnPreferences={{
        viewKey: 'hiring.candidates.list',
        defaultOrder: CANDIDATE_COLUMN_DEFAULT_ORDER,
      }}
      sort={{ by: sort.by, order: sort.order, onSort: handleSort }}
      onRowClick={onOpen}
      renderRowContextMenu={(candidate, position, close) => (
        <CandidateContextMenu
          candidate={candidate}
          position={position}
          canManage={canManage}
          onClose={close}
          onOpen={onOpen}
          onEdit={onEdit}
          onAssign={onAssign}
        />
      )}
    />
  )
}
