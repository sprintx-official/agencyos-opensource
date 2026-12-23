import { useMemo, useRef, useState, useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { User } from '@agencyos/types'
import { Modal } from '@/shared/components/modal/modal'
import { DeliverablesTable } from '@/features/projects/deliverables-list/deliverables-table'
import { buildDeliverableColumns } from '@/features/projects/deliverables-list/columns'
import { useUpdateDeliverable } from '@/features/projects/deliverables-list/api'
import { useAssignableUsers } from '@/features/projects/deliverables-list/meta'
import type { DashboardFilters } from '../types'
import { useRevenueDrilldown, type RevenueDrilldownMetric } from '../use-fiverr-dashboard'

const TITLES: Record<RevenueDrilldownMetric, string> = {
  total: 'Revenue — All Orders',
  new: 'Revenue — New-Lead Orders',
  older: 'Revenue — Older-Lead Orders',
}

interface RevenueDrilldownPanelProps {
  metric: RevenueDrilldownMetric | null
  filters: DashboardFilters
  onClose: () => void
}

export function RevenueDrilldownPanel({ metric, filters, onClose }: RevenueDrilldownPanelProps) {
  const { data, isLoading } = useRevenueDrilldown(metric, filters)
  const [sort, setSortCol] = useState('createdAt')
  const [order, setOrder] = useState<'asc' | 'desc'>('desc')

  const queryClient = useQueryClient()
  const update = useUpdateDeliverable()
  const { data: users = [] } = useAssignableUsers()
  const usersRef = useRef<User[]>(users)
  useEffect(() => {
    usersRef.current = users
  })

  const columns = useMemo(
    () =>
      buildDeliverableColumns({
        onFieldUpdate: (id, projectId, body) =>
          update.mutateAsync({ id, projectId, data: body }).then(() => {
            queryClient.invalidateQueries({ queryKey: ['fiverr-dashboard'] })
          }),
        getUsers: () => usersRef.current,
      }).map((c) =>
        c.id === 'startDate' ? { ...c, meta: { ...(c.meta as object), defaultVisible: true } } : c,
      ),
    [update.mutateAsync, queryClient],
  )

  function handleSort(col: string) {
    if (sort === col) setOrder((o) => (o === 'asc' ? 'desc' : 'asc'))
    else {
      setSortCol(col)
      setOrder('asc')
    }
  }

  return (
    <Modal open={metric !== null} onClose={onClose}>
      <div className="relative bg-white rounded-2xl border border-border shadow-2xl w-[90vw] max-w-[90vw] max-h-[88vh] flex flex-col modal-panel">
        <div className="flex items-center justify-between gap-2 px-5 py-4 border-b border-border">
          <div>
            <h2
              className="text-lg text-ink"
              style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
            >
              {metric ? TITLES[metric] : ''}
            </h2>
            {data && (
              <p className="text-xs text-muted mt-0.5">
                {data.total} order{data.total === 1 ? '' : 's'}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-muted hover:text-ink text-sm px-2 py-1"
          >
            Close
          </button>
        </div>

        <div className="flex-1 min-h-0 flex flex-col p-3">
          <DeliverablesTable
            rows={data?.rows ?? []}
            columns={columns}
            isLoading={isLoading}
            sort={sort}
            order={order}
            onSort={handleSort}
            viewKey="fiverr.revenue-orders"
          />
        </div>
      </div>
    </Modal>
  )
}
