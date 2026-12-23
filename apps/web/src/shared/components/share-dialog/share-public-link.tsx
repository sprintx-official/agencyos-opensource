import { useEffect, useRef, useState } from 'react'
import { InfoIcon, LinkIcon } from './share-dialog-icons'
import { ShareToggle } from './share-dialog-row'
import type { PublicLinkConfig } from './share-dialog-types'

export function SharePublicLink({
  publicLink,
  pending,
}: {
  publicLink: PublicLinkConfig
  pending?: boolean
}) {
  const [copied, setCopied] = useState(false)
  const [password, setPassword] = useState('')
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(() => () => clearTimeout(timer.current), [])

  function handleCopy() {
    navigator.clipboard.writeText(publicLink.url).then(() => {
      setCopied(true)
      clearTimeout(timer.current)
      timer.current = setTimeout(() => setCopied(false), 2500)
    })
  }

  return (
    <div className="mt-2 border-t border-border pt-2">
      <div className="flex h-10 items-center gap-2 px-2">
        <span className="text-muted">
          <LinkIcon />
        </span>
        <span className="text-sm font-medium text-ink">Public link</span>
        <span className="group/info relative inline-flex">
          <button
            type="button"
            aria-label="About public links"
            className="cursor-pointer rounded text-muted/70 transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40"
          >
            <InfoIcon />
          </button>
          <span className="pointer-events-none absolute bottom-6 left-1/2 z-10 hidden w-56 -translate-x-1/2 rounded-lg bg-ink px-2.5 py-2 text-xs font-medium leading-[18px] text-white shadow-lg group-focus-within/info:block group-hover/info:block">
            Anyone with this link can view it without signing in.
          </span>
        </span>
        <span className="flex-1" />
        {publicLink.enabled && (
          <button
            type="button"
            onClick={handleCopy}
            className={`h-6 cursor-pointer rounded-md border border-border px-2 text-xs font-medium text-muted transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40 ${copied ? 'bg-black/[0.09] text-ink' : 'bg-white hover:bg-black/[0.04]'}`}
          >
            {copied ? 'Copied!' : 'Copy link'}
          </button>
        )}
        <ShareToggle
          checked={publicLink.enabled}
          locked={pending}
          label={publicLink.enabled ? 'Disable public link' : 'Enable public link'}
          onClick={() => publicLink.onToggle(!publicLink.enabled)}
        />
      </div>

      {publicLink.enabled && (
        <div className="flex flex-col gap-2 px-2 pb-1">
          <input
            readOnly
            value={publicLink.url}
            onFocus={(e) => e.currentTarget.select()}
            aria-label="Public link URL"
            className="h-8 w-full truncate rounded-lg border border-border bg-black/[0.02] px-2.5 text-xs text-muted focus:border-ink focus:outline-none"
          />
          {publicLink.onSetPassword && (
            <form
              className="relative"
              onSubmit={(e) => {
                e.preventDefault()
                if (password.trim()) publicLink.onSetPassword?.(password.trim())
              }}
            >
              <input
                type="text"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-label="Link password"
                placeholder={
                  publicLink.passwordSet
                    ? 'Protected — set a new password'
                    : 'Set a password (optional)'
                }
                className="h-8 w-full rounded-lg border border-border bg-white pl-2.5 pr-14 text-xs placeholder:text-muted/60 focus:border-ink focus:outline-none focus:ring-2 focus:ring-ink/10"
              />
              <button
                type="submit"
                disabled={!password.trim() || pending}
                className="absolute right-1 top-1/2 h-6 cursor-pointer disabled:cursor-not-allowed -translate-y-1/2 rounded-md bg-ink px-2 text-xs text-white transition-opacity hover:opacity-90 disabled:opacity-30"
              >
                Set
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  )
}
