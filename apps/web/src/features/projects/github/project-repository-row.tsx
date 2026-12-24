import { useEffect, useRef, useState } from 'react'
import type { ProjectRepositoryView } from '@agencyos/types'
import { MoreHorizontal } from 'lucide-react'
import { BranchPickerPopover } from './branch-picker-popover'

interface RowProps {
  repository: ProjectRepositoryView
  canConfigure: boolean
  branchPending: boolean
  onBranchChange: (branch: string) => void
  onTest: () => void
  onRemove: () => void
}

export function ProjectRepositoryRow(props: RowProps) {
  const { repository, canConfigure } = props
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null)
  const [confirmRemove, setConfirmRemove] = useState(false)
  const [branchOpenRequest, setBranchOpenRequest] = useState(0)

  return (
    <div
      className="relative px-4 py-3"
      onContextMenu={
        canConfigure
          ? (event) => {
              event.preventDefault()
              setMenu({ x: event.clientX, y: event.clientY })
            }
          : undefined
      }
    >
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="truncate text-sm font-medium text-ink">{repository.fullName}</p>
            <span className="rounded-full bg-warm px-2 py-0.5 text-[10px] text-muted">
              {repository.visibility}
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] ${
                repository.status === 'ACTIVE'
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-red-50 text-red-700'
              }`}
            >
              {repository.status === 'ACTIVE' ? 'Active' : 'Access lost'}
            </span>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-muted">
            {canConfigure ? (
              <BranchPickerPopover
                projectId={repository.projectId}
                mappingId={repository.id}
                configuredBranch={repository.configuredBranch}
                githubDefaultBranch={repository.githubDefaultBranch}
                pending={props.branchPending}
                openRequest={branchOpenRequest}
                onChange={props.onBranchChange}
              />
            ) : (
              <span>{repository.configuredBranch}</span>
            )}
            <span>
              Last access{' '}
              {repository.lastAccessedAt
                ? new Date(repository.lastAccessedAt).toLocaleString()
                : 'not tested'}
            </span>
            <span>
              Linked by {repository.linkedBy.firstName} {repository.linkedBy.lastName}
            </span>
          </div>
        </div>
        {canConfigure && (
          <button
            type="button"
            onClick={(event) => {
              const rect = event.currentTarget.getBoundingClientRect()
              setMenu({ x: rect.right - 176, y: rect.bottom + 4 })
            }}
            className="rounded-lg p-1.5 text-muted hover:bg-warm"
            aria-label="Repository actions"
          >
            <MoreHorizontal className="h-4 w-4" />
          </button>
        )}
      </div>

      {confirmRemove && (
        <div className="mt-3 flex items-center gap-2 rounded-lg bg-red-50 p-2 text-xs">
          <span className="flex-1 text-red-700">Remove this repository from the project?</span>
          <button
            data-manage="projects"
            type="button"
            onClick={() => {
              props.onRemove()
              setConfirmRemove(false)
            }}
            className="font-medium text-red-700"
          >
            Remove
          </button>
          <button type="button" onClick={() => setConfirmRemove(false)} className="text-muted">
            Cancel
          </button>
        </div>
      )}

      {menu && (
        <RepositoryMenu
          position={menu}
          onClose={() => setMenu(null)}
          onTest={() => {
            props.onTest()
            setMenu(null)
          }}
          onChangeBranch={() => {
            setBranchOpenRequest((value) => value + 1)
            setMenu(null)
          }}
          onRemove={() => {
            setConfirmRemove(true)
            setMenu(null)
          }}
        />
      )}
    </div>
  )
}

function RepositoryMenu({
  position,
  onClose,
  onTest,
  onChangeBranch,
  onRemove,
}: {
  position: { x: number; y: number }
  onClose: () => void
  onTest: () => void
  onChangeBranch: () => void
  onRemove: () => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const close = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) onClose()
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [onClose])
  return (
    <div
      ref={ref}
      role="menu"
      className="fixed z-50 w-44 rounded-lg border border-border bg-white py-1 shadow-lg"
      style={{ left: position.x, top: position.y }}
    >
      <button
        type="button"
        onClick={onChangeBranch}
        className="w-full px-3 py-2 text-left text-xs hover:bg-warm"
      >
        Change branch
      </button>
      <button
        type="button"
        onClick={onTest}
        className="w-full px-3 py-2 text-left text-xs hover:bg-warm"
      >
        Test access
      </button>
      <button
        data-manage="projects"
        type="button"
        onClick={onRemove}
        className="w-full px-3 py-2 text-left text-xs text-red-600 hover:bg-red-50"
      >
        Remove
      </button>
    </div>
  )
}
