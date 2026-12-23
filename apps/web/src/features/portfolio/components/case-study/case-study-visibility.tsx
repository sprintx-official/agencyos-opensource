import { useState } from 'react'
import { toast } from 'sonner'
import type { PortfolioVisibility } from '@agencyos/types'

const options: Array<{ value: PortfolioVisibility; label: string; hint: string }> = [
  { value: 'PUBLIC', label: 'Public', hint: 'Named, indexed, in the sitemap.' },
  {
    value: 'ANONYMOUS',
    label: 'Anonymous',
    hint: 'Indexed, but shown under the anonymous name with no logos or PDF.',
  },
  {
    value: 'PRIVATE',
    label: 'Private',
    hint: 'Named, reachable only by the private link, never indexed or listed.',
  },
]

const siteUrl = () => import.meta.env.VITE_PORTFOLIO_SITE_URL || window.location.origin

export function VisibilityControl({
  value,
  onChange,
}: {
  value: PortfolioVisibility
  onChange: (value: PortfolioVisibility) => void
}) {
  const active = options.find((option) => option.value === value)
  return (
    <div className="space-y-1.5">
      <span className="text-sm font-medium text-[#353530]">Visibility</span>
      <div
        aria-label="Visibility"
        className="inline-flex rounded-lg border border-[#dcdcd6] bg-[#fafaf7] p-0.5"
        role="radiogroup"
      >
        {options.map((option) => (
          <button
            aria-checked={option.value === value}
            className={`rounded-md px-3 py-1.5 text-sm transition ${
              option.value === value ? 'bg-[#252521] text-white' : 'text-[#353530] hover:bg-white'
            }`}
            key={option.value}
            onClick={() => onChange(option.value)}
            role="radio"
            type="button"
          >
            {option.label}
          </button>
        ))}
      </div>
      {active && <p className="text-xs text-muted">{active.hint}</p>}
    </div>
  )
}

export function PrivateShareLink({
  slug,
  shareToken,
  onRegenerate,
  regenerating = false,
}: {
  slug: string
  shareToken: string
  onRegenerate: () => void
  regenerating?: boolean
}) {
  const [confirming, setConfirming] = useState(false)
  const path = `/work/${slug}-${shareToken}`

  async function copy() {
    try {
      await navigator.clipboard.writeText(`${siteUrl()}${path}`)
      toast.success('Private link copied')
    } catch {
      toast.error('Could not copy link')
    }
  }

  return (
    <div className="space-y-2 rounded-lg bg-[#fafaf7] p-3">
      <span className="text-sm font-medium text-[#353530]">Private link</span>
      <code
        className="block break-all rounded bg-white px-2 py-1.5 text-xs"
        data-testid="share-path"
      >
        {path}
      </code>
      <p className="text-xs text-muted">The page appears after the next website build.</p>
      <div className="flex gap-2">
        <button
          className="rounded-lg border bg-white px-3 py-1.5 text-xs"
          onClick={copy}
          type="button"
        >
          Copy link
        </button>
        <button
          className="rounded-lg border bg-white px-3 py-1.5 text-xs text-red-600 disabled:opacity-50"
          disabled={regenerating}
          onClick={() => {
            if (!confirming) {
              setConfirming(true)
              return
            }
            setConfirming(false)
            onRegenerate()
          }}
          type="button"
        >
          {confirming ? 'Confirm: old link stops working' : 'Regenerate link'}
        </button>
      </div>
    </div>
  )
}
