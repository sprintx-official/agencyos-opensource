import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { useCreateAccount, useUpdateAccount } from '@/features/accounts/api'
import { useQueryClient } from '@tanstack/react-query'
import { detectLinkKind } from '@agencyos/validation'

type SourceChipValue = 'UPWORK' | 'FIVERR' | 'LINKEDIN' | 'REFERRAL' | 'DIRECT'

const SOURCE_CHIPS: { label: string; source: SourceChipValue; outbound: boolean }[] = [
  { label: 'Upwork', source: 'UPWORK', outbound: false },
  { label: 'Fiverr', source: 'FIVERR', outbound: false },
  { label: 'LinkedIn', source: 'LINKEDIN', outbound: true },
  { label: 'Referral', source: 'REFERRAL', outbound: false },
  { label: 'Cold', source: 'DIRECT', outbound: true },
]

export function QuickAddRow({ inputRef }: { inputRef?: React.RefObject<HTMLInputElement | null> }) {
  const [name, setName] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [prompt, setPrompt] = useState<{
    id: string
    name: string
    awaitingUrl: boolean
  } | null>(null)
  const [url, setUrl] = useState('')
  const qc = useQueryClient()
  const createAccount = useCreateAccount<{ name: string }>()
  const updateAccount = useUpdateAccount()
  const timerRef = useRef<number | null>(null)

  // Auto-dismiss the source prompt after 6 s of inactivity
  useEffect(() => {
    if (!prompt || prompt.awaitingUrl) return
    if (timerRef.current) window.clearTimeout(timerRef.current)
    timerRef.current = window.setTimeout(() => setPrompt(null), 6000)
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current)
    }
  }, [prompt])

  async function handleCreate() {
    const trimmed = name.trim()
    if (!trimmed) return
    setSubmitting(true)
    try {
      const res = (await createAccount.mutateAsync({ name: trimmed })) as {
        data: { id: string; name: string }
      }
      const created = res.data
      setPrompt({ id: created.id, name: created.name, awaitingUrl: false })
      setName('')
      qc.invalidateQueries({ queryKey: ['accounts'] })
    } catch {
      toast.error('Failed to create account')
    } finally {
      setSubmitting(false)
    }
  }

  async function pickSource(chip: (typeof SOURCE_CHIPS)[number]) {
    if (!prompt) return
    try {
      await updateAccount.mutateAsync({ id: prompt.id, data: { source: chip.source } })
      qc.invalidateQueries({ queryKey: ['accounts'] })
      if (chip.outbound) {
        setPrompt({ ...prompt, awaitingUrl: true })
      } else {
        setPrompt(null)
      }
    } catch {
      toast.error('Failed to set source')
    }
  }

  async function saveUrl() {
    if (!prompt || !url.trim()) {
      setPrompt(null)
      setUrl('')
      return
    }
    const kind = detectLinkKind(url)
    try {
      await updateAccount.mutateAsync({
        id: prompt.id,
        data: { links: [{ kind, url: url.trim() }] },
      })
      qc.invalidateQueries({ queryKey: ['accounts'] })
      toast.success('Link saved')
    } catch {
      toast.error('Failed to save link')
    } finally {
      setPrompt(null)
      setUrl('')
    }
  }

  return (
    <div className="border-b border-dashed border-border" data-manage="accounts">
      <div className="px-5 py-3">
        <input
          ref={inputRef}
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleCreate()
            if (e.key === 'Escape') setName('')
          }}
          disabled={submitting}
          placeholder="Type a name and press Enter to add an account…"
          className="w-full bg-transparent text-sm text-ink outline-none placeholder:text-muted/60"
        />
      </div>

      {prompt && !prompt.awaitingUrl && (
        <div className="px-5 pb-3 flex items-center gap-2 flex-wrap">
          <span className="text-[12px] text-muted">
            Where did <span className="text-ink font-medium">{prompt.name}</span> come from?
          </span>
          {SOURCE_CHIPS.map((chip) => (
            <button
              key={chip.source}
              type="button"
              onClick={() => pickSource(chip)}
              className="text-[11px] px-2.5 py-1 rounded-full bg-white border border-border hover:bg-warm"
            >
              {chip.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setPrompt(null)}
            className="text-[11px] px-2.5 py-1 rounded-full text-muted hover:text-ink"
          >
            Skip
          </button>
        </div>
      )}

      {prompt?.awaitingUrl && (
        <div className="px-5 pb-3 flex items-center gap-2">
          <input
            autoFocus
            type="text"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') saveUrl()
              if (e.key === 'Escape') {
                setPrompt(null)
                setUrl('')
              }
            }}
            placeholder="Paste profile URL…"
            className="flex-1 text-sm bg-white border border-border rounded-lg px-3 py-1.5 outline-none"
          />
          <button
            data-manage="accounts"
            type="button"
            onClick={saveUrl}
            className="text-[11px] px-3 py-1.5 rounded-lg bg-ink text-surface"
          >
            Save
          </button>
        </div>
      )}
    </div>
  )
}
