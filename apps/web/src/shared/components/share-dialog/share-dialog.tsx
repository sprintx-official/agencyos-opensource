import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { Modal } from '@/shared/components/modal'
import { ClearIcon, SearchIcon } from './share-dialog-icons'
import { ShareTeamRow } from './share-team-row'
import { ShareDialogRow, type ShareRow } from './share-dialog-row'
import { SharePublicLink } from './share-public-link'
import type { ShareCandidate, ShareDialogProps } from './share-dialog-types'

export function ShareDialog({
  open,
  onClose,
  title,
  subtitle,
  people,
  levels,
  onAdd,
  onUpdateLevel,
  onRemove,
  candidates,
  excludeUserIds,
  publicLink,
  team,
  topContent,
  bottomContent,
  pending,
  loading,
  defaultLevel: defaultLevelProp,
  readOnly,
}: ShareDialogProps) {
  const [query, setQuery] = useState('')
  const [pendingLevels, setPendingLevels] = useState<Record<string, string>>({})
  const [optimistic, setOptimistic] = useState<Record<string, boolean>>({})
  const [browsing, setBrowsing] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (open) return
    setQuery('')
    setPendingLevels({})
    setOptimistic({})
    setBrowsing(false)
  }, [open])

  const peopleByUserId = useMemo(() => new Map(people.map((p) => [p.userId, p])), [people])

  useEffect(() => {
    setOptimistic((prev) => {
      const next = Object.fromEntries(
        Object.entries(prev).filter(([userId, want]) => peopleByUserId.has(userId) !== want),
      )
      return Object.keys(next).length === Object.keys(prev).length ? prev : next
    })
    setPendingLevels((prev) => {
      const next = Object.fromEntries(
        Object.entries(prev).filter(([userId]) => !peopleByUserId.has(userId)),
      )
      return Object.keys(next).length === Object.keys(prev).length ? prev : next
    })
  }, [peopleByUserId])

  const searching = browsing || query.trim().length > 0

  const toRow = useCallback(
    (userId: string, candidate?: ShareCandidate): ShareRow => {
      const person = peopleByUserId.get(userId)
      const isMember = optimistic[userId] ?? !!person
      return {
        userId,
        name: candidate ? `${candidate.firstName} ${candidate.lastName}` : (person?.name ?? ''),
        email: candidate?.email,
        avatarUrl: person?.avatarUrl ?? candidate?.avatarUrl,
        level: person?.level,
        locked: person?.locked ?? false,
        isMember,
        hasAccess: isMember || !!candidate?.implicitAccess,
        badge: person?.badge ?? candidate?.badge,
        implicitAccess: candidate?.implicitAccess,
        accessLabel: candidate?.accessLabel,
      }
    },
    [peopleByUserId, optimistic],
  )

  const candidateById = useMemo(() => new Map(candidates.map((c) => [c.id, c])), [candidates])

  const [teamOverride, setTeamOverride] = useState<boolean>()
  const teamFlag = team && 'onToggleShared' in team ? team : undefined

  useEffect(() => setTeamOverride(undefined), [teamFlag?.shared])

  const teamMemberRows = useMemo(
    () =>
      (team?.memberIds ?? []).map((id) => {
        const row = toRow(id, candidateById.get(id))
        return { ...row, level: row.level ?? team?.level }
      }),
    [team?.memberIds, team?.level, candidateById, toRow],
  )

  const teamShared = teamFlag
    ? (teamOverride ?? teamFlag.shared)
    : teamMemberRows.length > 0 && teamMemberRows.every((row) => row.isMember)

  const teamRows = useMemo(
    () =>
      teamFlag && teamShared
        ? teamMemberRows.map((row) =>
            row.isMember || row.implicitAccess
              ? row
              : { ...row, hasAccess: true, implicitAccess: teamFlag.sharedAccessLabel },
          )
        : teamMemberRows,
    [teamFlag, teamShared, teamMemberRows],
  )

  const rows = useMemo<ShareRow[]>(() => {
    const q = query.trim().toLowerCase()
    const excluded = new Set(excludeUserIds ?? [])
    const byAccess = (a: ShareRow, b: ShareRow) =>
      Number(b.isMember) - Number(a.isMember) ||
      Number(b.hasAccess) - Number(a.hasAccess) ||
      a.name.localeCompare(b.name)
    if (!searching) {
      const implicit = candidates
        .filter((c) => c.implicitAccess && c.status !== 'INACTIVE' && !peopleByUserId.has(c.id))
        .sort(
          (a, b) =>
            (a.implicitRank ?? 9) - (b.implicitRank ?? 9) ||
            `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`),
        )
        .map((c) => toRow(c.id, c))
      return [...people.map((p) => toRow(p.userId, candidateById.get(p.userId))), ...implicit]
    }
    return candidates
      .filter((candidate) => {
        if (excluded.has(candidate.id)) return false
        if (candidate.status === 'INACTIVE') return false
        const name = `${candidate.firstName} ${candidate.lastName}`.toLowerCase()
        return name.includes(q) || (candidate.email ?? '').toLowerCase().includes(q)
      })
      .map((candidate) => toRow(candidate.id, candidate))
      .sort(byAccess)
  }, [searching, query, excludeUserIds, candidates, candidateById, people, peopleByUserId, toRow])

  if (!open) return null

  const defaultLevel = defaultLevelProp ?? levels?.[0]?.value ?? ''
  const levelFor = (row: ShareRow) =>
    pendingLevels[row.userId] ?? row.level ?? (row.implicitAccess ? '' : defaultLevel)
  const accessCount = rows.length

  function exitBrowse() {
    setQuery('')
    setBrowsing(false)
  }

  function handlePanelKey(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key !== 'Escape' || !searching) return
    if (e.target instanceof Element && e.target.closest('[popover]')) return
    e.preventDefault()
    e.stopPropagation()
    exitBrowse()
    inputRef.current?.focus()
  }

  function handleToggle(row: ShareRow) {
    const next = !row.isMember
    setOptimistic((prev) => ({ ...prev, [row.userId]: next }))
    const result = next
      ? onAdd(row.userId, levels ? levelFor(row) || defaultLevel : undefined)
      : onRemove(row.userId)
    Promise.resolve(result).catch(() =>
      setOptimistic((prev) => {
        const next = { ...prev }
        delete next[row.userId]
        return next
      }),
    )
  }

  function setOptimisticMany(userIds: string[], value: boolean | undefined) {
    setOptimistic((prev) => {
      const next = { ...prev }
      for (const id of userIds) {
        if (value === undefined) delete next[id]
        else next[id] = value
      }
      return next
    })
  }

  function handleTeamToggle() {
    if (!team) return
    if ('onToggleShared' in team) {
      const next = !teamShared
      setTeamOverride(next)
      Promise.resolve(team.onToggleShared(next)).catch(() => setTeamOverride(undefined))
      return
    }
    if (teamShared) {
      teamRows.filter((row) => !row.locked).forEach(handleToggle)
      return
    }
    const missing = teamRows.filter((row) => !row.isMember).map((row) => row.userId)
    setOptimisticMany(missing, true)
    Promise.resolve(team.onShareAll(missing)).catch(() => setOptimisticMany(missing, undefined))
  }

  const duplicateNames = new Set(
    [...rows, ...teamRows]
      .filter((row, i, all) => all.findIndex((r) => r.userId === row.userId) === i)
      .map((row) => row.name)
      .filter((name, i, all) => all.indexOf(name) !== i),
  )

  const renderRow = (row: ShareRow) => (
    <ShareDialogRow
      key={row.userId}
      row={row}
      readOnly={readOnly}
      showEmail={duplicateNames.has(row.name)}
      levels={levels}
      level={levelFor(row)}
      canChangeLevel={!readOnly && !row.locked && (!row.isMember || !!onUpdateLevel)}
      onLevelChange={(value) => {
        setPendingLevels((prev) => ({ ...prev, [row.userId]: value }))
        if (row.isMember) onUpdateLevel?.(row.userId, value)
        else if (row.implicitAccess) handleToggle({ ...row, level: value })
      }}
      onToggle={() => handleToggle(row)}
    />
  )

  const sectionLabel = searching
    ? query.trim()
      ? `${rows.length} ${rows.length === 1 ? 'person' : 'people'}`
      : 'Everyone in the workspace'
    : 'People with access'

  return (
    <Modal open onClose={onClose} ariaLabel={title} initialFocusRef={inputRef}>
      <div
        onKeyDown={handlePanelKey}
        className="modal-panel mx-4 mt-[12vh] flex max-h-[76vh] w-full self-start max-w-[500px] flex-col rounded-xl bg-white p-4 shadow-2xl sm:mx-0"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="truncate text-base font-semibold leading-5 text-ink">{title}</h2>
            {subtitle && <p className="mt-0.5 text-sm leading-4 text-muted">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full bg-black/[0.06] text-muted transition-colors hover:bg-black/[0.09] hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40"
          >
            <ClearIcon />
          </button>
        </div>

        <div className="mt-4 flex min-h-0 flex-1 flex-col overflow-y-auto">
          {topContent && <div className="mb-3">{topContent}</div>}

          {!readOnly && (
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted/70">
                <SearchIcon />
              </span>
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value)
                  setBrowsing(true)
                }}
                onClick={() => setBrowsing(true)}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') setBrowsing(true)
                }}
                placeholder="Search people to add…"
                aria-label="Search people"
                className="h-10 w-full rounded-[10px] border border-border bg-white pl-8 pr-10 text-sm text-ink transition-colors placeholder:text-muted/60 hover:border-ink/25 focus:border-ink focus:outline-none focus:ring-2 focus:ring-ink/10"
              />
              {searching && (
                <button
                  type="button"
                  onClick={() => {
                    exitBrowse()
                    inputRef.current?.focus()
                  }}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 flex h-6 w-6 cursor-pointer -translate-y-1/2 items-center justify-center rounded-md bg-black/[0.06] text-muted transition-colors hover:bg-black/[0.09] hover:text-ink"
                >
                  <ClearIcon />
                </button>
              )}
            </div>
          )}

          <div className="flex items-center justify-between px-2 pb-1.5 pt-4">
            <span className="text-xs font-medium text-muted">{sectionLabel}</span>
            {!searching && !loading && (
              <span className="text-xs tabular-nums text-muted/70">{accessCount}</span>
            )}
          </div>

          {loading && rows.length === 0 ? (
            <div className="space-y-1" aria-busy="true">
              {[0, 1, 2].map((i) => (
                <div key={i} className="flex h-10 items-center gap-2.5 px-2">
                  <span className="h-6 w-6 animate-pulse rounded-full bg-black/[0.06]" />
                  <span className="h-3 w-32 animate-pulse rounded bg-black/[0.06]" />
                </div>
              ))}
            </div>
          ) : rows.length > 0 ? (
            <div className="max-h-72 overflow-y-auto">{rows.map(renderRow)}</div>
          ) : (
            <p className="px-2 py-6 text-center text-sm text-muted">
              {searching ? (
                'No people found'
              ) : readOnly ? (
                'No one has access yet.'
              ) : (
                <>
                  No one has access yet.{' '}
                  <button
                    data-manage=""
                    type="button"
                    onClick={() => {
                      setBrowsing(true)
                      inputRef.current?.focus()
                    }}
                    className="cursor-pointer font-medium text-ink underline decoration-border underline-offset-4 hover:decoration-ink"
                  >
                    Add people
                  </button>
                </>
              )}
            </p>
          )}

          {team && !searching && !readOnly && (
            <div className="mt-3 border-t border-border pt-2">
              <p className="px-2 pb-1 pt-2 text-xs font-medium text-muted">Share with</p>
              <ShareTeamRow
                name={team.name}
                badge={team.badge}
                count={team.memberIds?.length}
                checked={teamShared}
                disabled={
                  !teamFlag && (!teamRows.length || (teamShared && teamRows.every((r) => r.locked)))
                }
                onToggle={handleTeamToggle}
              >
                {teamRows.map(renderRow)}
              </ShareTeamRow>
            </div>
          )}

          {publicLink && !searching && !readOnly && (
            <SharePublicLink publicLink={publicLink} pending={pending} />
          )}

          {bottomContent && !searching && <div className="mt-3">{bottomContent}</div>}
        </div>
      </div>
    </Modal>
  )
}
