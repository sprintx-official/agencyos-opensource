import { useEffect, useRef, useState } from 'react'
import type { VaultEnvironmentInfo } from '@agencyos/types'
import { useCreateEnvironment, type VaultScope } from '../hooks/use-vault-environments'
import { KIND_STYLES, detectEnvKind } from './vault-environment-tag'

interface VaultEnvironmentTagInputProps {
  scope: VaultScope
  environments: VaultEnvironmentInfo[]
  value: string | null
  onChange: (environmentId: string) => void
}

export function VaultEnvironmentTagInput({
  scope,
  environments,
  value,
  onChange,
}: VaultEnvironmentTagInputProps) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const containerRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const createEnv = useCreateEnvironment(scope)

  const selected = environments.find((e) => e.id === value) ?? null

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
        setQuery('')
      }
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [])

  const q = query.trim().toLowerCase()
  const matches = q ? environments.filter((e) => e.name.toLowerCase().includes(q)) : environments
  const exactMatch = environments.some((e) => e.name.toLowerCase() === q)
  const canCreate = q.length > 0 && !exactMatch

  function pick(id: string) {
    onChange(id)
    setOpen(false)
    setQuery('')
  }

  async function handleCreate() {
    const name = query.trim()
    if (!name) return
    try {
      const env = await createEnv.mutateAsync({ name, kind: detectEnvKind(name) })
      pick(env.id)
    } catch {
      /* toast handled by mutation */
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v)
          setTimeout(() => inputRef.current?.focus(), 0)
        }}
        className="w-full flex items-center gap-2 px-3.5 py-2.5 border border-border rounded-lg bg-white text-left text-sm hover:border-ink/40 transition-colors"
      >
        {selected ? (
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ${KIND_STYLES[selected.kind].bg} ${KIND_STYLES[selected.kind].text}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${KIND_STYLES[selected.kind].dot}`} />
            {selected.name}
          </span>
        ) : (
          <span className="text-muted">Type or pick an environment…</span>
        )}
        <svg
          className="w-4 h-4 text-muted shrink-0 ml-auto"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {open && (
        <div className="absolute z-50 mt-1 w-full bg-white border border-border rounded-lg shadow-lg overflow-hidden">
          <div className="p-2 border-b border-border">
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  if (canCreate) handleCreate()
                  else if (matches[0]) pick(matches[0].id)
                } else if (e.key === 'Escape') {
                  setOpen(false)
                }
              }}
              placeholder="Type environment name…"
              className="w-full px-2.5 py-1.5 text-sm border border-border rounded-md outline-none focus:ring-1 focus:ring-ink/20"
            />
          </div>
          <div className="max-h-56 overflow-auto">
            {matches.map((env) => (
              <button
                key={env.id}
                type="button"
                onClick={() => pick(env.id)}
                className={`w-full flex items-center gap-2 px-3 py-2 text-left text-sm hover:bg-gray-50 transition-colors ${
                  env.id === value ? 'bg-gray-50' : ''
                }`}
              >
                <span className={`h-2 w-2 rounded-full ${KIND_STYLES[env.kind].dot}`} />
                <span className="text-ink truncate">{env.name}</span>
                <span className="text-xs text-muted ml-auto">
                  {env.credentialCount} cred{env.credentialCount === 1 ? '' : 's'}
                </span>
              </button>
            ))}
            {matches.length === 0 && !canCreate && (
              <div className="px-3 py-3 text-sm text-muted text-center">No environments yet</div>
            )}
          </div>
          {canCreate && (
            <button
              type="button"
              onClick={handleCreate}
              disabled={createEnv.isPending}
              className="w-full px-3 py-2.5 text-left text-sm font-medium text-blue-600 hover:bg-blue-50 border-t border-border transition-colors disabled:opacity-50"
            >
              {createEnv.isPending ? 'Creating…' : `Create environment “${query.trim()}”`}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
