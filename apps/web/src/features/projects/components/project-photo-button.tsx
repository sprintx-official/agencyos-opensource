import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Camera } from 'lucide-react'
import { useClampToViewport } from '@/shared/hooks/use-clamp-to-viewport'
import { PHOTO_ACCEPT, usePhotoActions } from '../api/photos'

interface ProjectPhotoButtonProps {
  project: { id: string; avatarUrl?: string | null }
  canChange: boolean
  children: ReactNode
}

interface PhotoMenuProps {
  position: { x: number; y: number }
  hasPhoto: boolean
  onChange: () => void
  onRemove: () => void
  onClose: () => void
}

const itemClass = 'flex w-full items-center px-3 py-1.5 text-left text-xs text-ink hover:bg-warm'

function PhotoMenu({ position, hasPhoto, onChange, onRemove, onClose }: PhotoMenuProps) {
  const ref = useRef<HTMLDivElement>(null)
  const adjusted = useClampToViewport(ref, position)

  useEffect(() => {
    const closeOutside = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) onClose()
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('mousedown', closeOutside)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('mousedown', closeOutside)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [onClose])

  return (
    <div
      ref={ref}
      role="menu"
      onContextMenu={(event) => event.preventDefault()}
      className="fixed z-50 w-40 rounded-lg border border-border bg-white py-1 shadow-md"
      style={{ left: adjusted?.left ?? position.x, top: adjusted?.top ?? position.y }}
    >
      <button type="button" role="menuitem" className={itemClass} onClick={onChange}>
        Change photo
      </button>
      {hasPhoto && (
        <button type="button" role="menuitem" className={itemClass} onClick={onRemove}>
          Remove photo
        </button>
      )}
    </div>
  )
}

export function ProjectPhotoButton({ project, canChange, children }: ProjectPhotoButtonProps) {
  const input = useRef<HTMLInputElement>(null)
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null)
  const actions = usePhotoActions({ kind: 'project', targetId: project.id })

  if (!canChange) return <>{children}</>

  return (
    <>
      <button
        type="button"
        aria-label="Change project photo"
        title="Change photo (right-click for more)"
        disabled={actions.busy}
        onClick={() => input.current?.click()}
        onContextMenu={(event) => {
          event.preventDefault()
          setMenu({ x: event.clientX, y: event.clientY })
        }}
        className="group relative shrink-0 rounded-xl disabled:opacity-60"
      >
        {children}
        <span className="absolute inset-0 hidden items-center justify-center rounded-xl bg-ink/40 text-white group-hover:flex">
          <Camera size={16} aria-hidden="true" />
        </span>
      </button>
      <input
        ref={input}
        type="file"
        accept={PHOTO_ACCEPT}
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (file) actions.upload(file)
        }}
      />
      {menu && (
        <PhotoMenu
          position={menu}
          hasPhoto={!!project.avatarUrl}
          onClose={() => setMenu(null)}
          onChange={() => {
            setMenu(null)
            input.current?.click()
          }}
          onRemove={() => {
            setMenu(null)
            actions.remove()
          }}
        />
      )}
    </>
  )
}
