import { useEffect, useRef, useState, type ReactNode } from 'react'

interface Props {
  trigger: ReactNode
  onUploadFromComputer: () => void
  onPickFromFiles: () => void
  onAttachDoc: () => void
}

export function ComposerAttachMenu({
  trigger,
  onUploadFromComputer,
  onPickFromFiles,
  onAttachDoc,
}: Props) {
  const [open, setOpen] = useState(false)
  const wrapperRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const handleClick = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', handleClick)
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('mousedown', handleClick)
      document.removeEventListener('keydown', handleKey)
    }
  }, [open])

  const handleSelect = (action: () => void) => {
    setOpen(false)
    action()
  }

  return (
    <div ref={wrapperRef} className="relative inline-flex">
      <div onClick={() => setOpen((o) => !o)} className="inline-flex">
        {trigger}
      </div>
      {open && (
        <div className="absolute bottom-full left-0 mb-1 bg-white border border-border rounded-md shadow-lg min-w-[180px] py-1 text-[13px] z-50">
          <button
            type="button"
            className="w-full text-left px-3 py-1.5 hover:bg-surface cursor-pointer outline-none border-none bg-transparent"
            onClick={() => handleSelect(onUploadFromComputer)}
          >
            Upload from computer
          </button>
          <button
            type="button"
            className="w-full text-left px-3 py-1.5 hover:bg-surface cursor-pointer outline-none border-none bg-transparent"
            onClick={() => handleSelect(onPickFromFiles)}
          >
            Pick from files
          </button>
          <button
            type="button"
            className="w-full text-left px-3 py-1.5 hover:bg-surface cursor-pointer outline-none border-none bg-transparent"
            onClick={() => handleSelect(onAttachDoc)}
          >
            Attach a document
          </button>
        </div>
      )}
    </div>
  )
}
