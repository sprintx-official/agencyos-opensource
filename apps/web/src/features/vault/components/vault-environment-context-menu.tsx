import { useEffect, useRef, useState } from 'react'
import type { VaultEnvironmentInfo } from '@agencyos/types'
import { useClampToViewport } from '@/shared/hooks/use-clamp-to-viewport'

interface VaultEnvironmentContextMenuProps {
  env: VaultEnvironmentInfo
  position: { x: number; y: number } | null
  envVarCount: number
  onClose: () => void
  onCopyEnv: () => void
  onShare: () => void
  onRename: () => void
  onDelete: () => void
}

export function VaultEnvironmentContextMenu({
  env,
  position,
  envVarCount,
  onClose,
  onCopyEnv,
  onShare,
  onRename,
  onDelete,
}: VaultEnvironmentContextMenuProps) {
  const ref = useRef<HTMLDivElement>(null)
  const adjusted = useClampToViewport(ref, position)
  const [confirmingDelete, setConfirmingDelete] = useState(false)

  useEffect(() => {
    if (!position) return
    const onMouseDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose()
    }
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('mousedown', onMouseDown)
    document.addEventListener('keydown', onEsc)
    return () => {
      document.removeEventListener('mousedown', onMouseDown)
      document.removeEventListener('keydown', onEsc)
    }
  }, [position, onClose])

  if (!position) return null

  return (
    <div
      ref={ref}
      className="fixed z-50 w-44 bg-white border border-border rounded-lg shadow-md py-1"
      style={{ left: adjusted?.left ?? position.x, top: adjusted?.top ?? position.y }}
      role="menu"
    >
      <button
        onClick={() => {
          onCopyEnv()
          onClose()
        }}
        disabled={envVarCount === 0}
        className="w-full text-left px-3 py-1.5 text-xs hover:bg-warm flex items-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
      >
        <svg
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="text-muted"
        >
          <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
        </svg>
        {envVarCount > 0 ? `Copy all .env vars (${envVarCount})` : 'No .env vars to copy'}
      </button>

      {env.canManage && <div className="border-t border-border my-1" />}

      {env.canManage ? (
        <>
          <button
            data-manage="projects"
            onClick={() => {
              onShare()
              onClose()
            }}
            className="w-full text-left px-3 py-1.5 text-xs hover:bg-warm flex items-center gap-2"
          >
            <svg
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="text-muted"
            >
              <circle cx="18" cy="5" r="3" />
              <circle cx="6" cy="12" r="3" />
              <circle cx="18" cy="19" r="3" />
              <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
              <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
            </svg>
            Manage access…
          </button>
          <button
            data-manage="projects"
            onClick={() => {
              onRename()
              onClose()
            }}
            className="w-full text-left px-3 py-1.5 text-xs hover:bg-warm flex items-center gap-2"
          >
            <svg
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="text-muted"
            >
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
            </svg>
            Rename / settings…
          </button>
          {!confirmingDelete && (
            <button
              data-manage="projects"
              onClick={() => setConfirmingDelete(true)}
              className="w-full text-left px-3 py-1.5 text-xs text-red-600 hover:bg-red-50 flex items-center gap-2"
            >
              <svg
                width="12"
                height="12"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <polyline points="3 6 5 6 21 6" />
                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
              </svg>
              Delete environment
            </button>
          )}
          {confirmingDelete && (
            <div className="px-3 py-1.5 border-t border-border">
              <p className="text-xs text-ink mb-1.5">
                Delete &ldquo;{env.name}&rdquo; and its {env.credentialCount} credential
                {env.credentialCount === 1 ? '' : 's'}?
              </p>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => {
                    onDelete()
                    onClose()
                  }}
                  className="text-xs px-2 py-0.5 bg-red-600 text-white rounded font-medium hover:bg-red-700 transition-colors"
                >
                  Delete
                </button>
                <button
                  onClick={() => setConfirmingDelete(false)}
                  className="text-xs text-muted hover:text-ink transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </>
      ) : null}
    </div>
  )
}
