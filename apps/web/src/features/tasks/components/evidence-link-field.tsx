import { useEffect, useId, useRef, useState } from 'react'

interface EvidenceLinkFieldProps {
  label: string
  value: string | null
  onChange: (url: string) => void
  placeholder: string
  canEdit?: boolean
  showLabel?: boolean
}

export function EvidenceLinkField({
  label,
  value,
  onChange,
  placeholder,
  canEdit = true,
  showLabel = true,
}: EvidenceLinkFieldProps) {
  const inputId = useId()
  const [url, setUrl] = useState(value || '')
  const lastCommittedRef = useRef(value || '')

  useEffect(() => {
    const nextValue = value || ''
    setUrl(nextValue)
    lastCommittedRef.current = nextValue
  }, [value])

  const commitUrl = () => {
    if (url === lastCommittedRef.current) return
    lastCommittedRef.current = url
    onChange(url)
  }

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter') return
    commitUrl()
    event.currentTarget.blur()
  }

  return (
    <div>
      <label
        htmlFor={inputId}
        className={
          showLabel
            ? 'mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-muted'
            : 'sr-only'
        }
      >
        {label}
      </label>
      <div className="flex items-center gap-2.5 border border-border rounded-lg px-3.5 py-2.5 transition-all focus-within:border-ink/40 focus-within:ring-2 focus-within:ring-ink/[0.08]">
        <span className="text-muted text-sm flex-shrink-0">↗</span>
        <input
          id={inputId}
          type="url"
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          onBlur={commitUrl}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="flex-1 border-none outline-none text-[13px] text-tag-blue-text bg-transparent placeholder:text-border font-sans"
          readOnly={!canEdit}
        />
        {url && (
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Open ${label}`}
            className="text-[11px] text-muted px-2 py-0.5 rounded-md hover:bg-warm hover:text-ink transition-all cursor-pointer flex-shrink-0 no-underline"
          >
            Open ↗
          </a>
        )}
      </div>
    </div>
  )
}
