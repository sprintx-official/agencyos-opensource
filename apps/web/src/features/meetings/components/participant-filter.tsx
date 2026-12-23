import { useEffect, useRef, useState } from 'react'
import { UserAvatar } from '@/shared/components/user-avatar'
import { TeamAvatar } from '@/features/teams/components/team-avatar'
import type { TeamInfo } from '@agencyos/types'
import type { AccountContactOption, UserOption } from '../types'

interface ParticipantFilterProps {
  users: UserOption[]
  teams: TeamInfo[]
  contacts?: AccountContactOption[]
  value: string | null
  onChange: (id: string | null) => void
}

const MAX_VISIBLE = 6
const TEAM_PREFIX = 'team:'
const CONTACT_PREFIX = 'contact:'

export function ParticipantFilter({
  users,
  teams,
  contacts = [],
  value,
  onChange,
}: ParticipantFilterProps) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    function onDocClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDocClick)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDocClick)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  if (users.length === 0 && teams.length === 0 && contacts.length === 0) return null

  const selectedTeam = value?.startsWith(TEAM_PREFIX)
    ? (teams.find((t) => t.id === value.slice(TEAM_PREFIX.length)) ?? null)
    : null
  const selectedUser =
    value && !value.startsWith(TEAM_PREFIX) && !value.startsWith(CONTACT_PREFIX)
      ? (users.find((u) => u.id === value) ?? null)
      : null
  const selectedContact = value?.startsWith(CONTACT_PREFIX)
    ? (contacts.find((contact) => contact.id === value.slice(CONTACT_PREFIX.length)) ?? null)
    : null
  const hasSelection = Boolean(selectedTeam || selectedUser || selectedContact)

  const others = users.filter((u) => u.id !== value)
  const inline = others.slice(0, hasSelection ? MAX_VISIBLE - 1 : MAX_VISIBLE)
  const overflowCount = others.length - inline.length

  const q = search.trim().toLowerCase()
  const popoverTeams = teams.filter((t) => t.name.toLowerCase().includes(q))
  const popoverUsers = users.filter((u) => `${u.firstName} ${u.lastName}`.toLowerCase().includes(q))
  const popoverContacts = contacts.filter((contact) => contact.name.toLowerCase().includes(q))

  const select = (id: string) => {
    onChange(value === id ? null : id)
    setOpen(false)
    setSearch('')
  }

  return (
    <div ref={ref} className="relative flex items-center gap-2 flex-wrap">
      <span className="text-[11px] text-muted uppercase tracking-wider font-medium mr-0.5">
        Filter
      </span>

      {(selectedTeam || selectedUser || selectedContact) && (
        <div className="flex items-center gap-2 rounded-full bg-ink/90 text-surface pl-1 pr-3 py-1">
          {selectedTeam ? (
            <TeamAvatar name={selectedTeam.name} size="xs" className="rounded-full" />
          ) : (
            <UserAvatar
              name={
                selectedContact
                  ? selectedContact.name
                  : `${selectedUser!.firstName} ${selectedUser!.lastName}`
              }
              src={selectedUser?.avatarUrl}
              size="xs"
              className="size-4.5 text-[8px] rounded-full"
              userId={selectedUser?.id}
            />
          )}
          <span className="text-xs font-medium">
            {selectedTeam
              ? selectedTeam.name
              : selectedContact
                ? selectedContact.name
                : selectedUser!.firstName}
          </span>
          <button
            onClick={() => onChange(null)}
            title="Clear filter"
            className="hover:opacity-80 transition-opacity"
          >
            <svg
              width="11"
              height="11"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>
      )}

      {inline.map((u) => (
        <button
          key={u.id}
          onClick={() => onChange(u.id)}
          title={`${u.firstName} ${u.lastName}`}
          className="rounded-lg opacity-70 hover:opacity-100 transition-opacity"
        >
          <UserAvatar
            name={`${u.firstName} ${u.lastName}`}
            src={u.avatarUrl}
            size="sm"
            userId={u.id}
          />
        </button>
      ))}

      {(overflowCount > 0 || teams.length > 0) && (
        <button
          onClick={() => setOpen((o) => !o)}
          className="flex items-center gap-0.5 text-xs font-medium text-muted hover:text-ink px-2 py-1 rounded-lg hover:bg-warm transition-colors"
        >
          {overflowCount > 0 ? `+${overflowCount}` : 'More'}
          <svg
            width="11"
            height="11"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polyline points="6 9 12 15 18 9" />
          </svg>
        </button>
      )}

      {open && (
        <div className="absolute left-0 top-full mt-1 z-30 w-64 bg-white border border-border rounded-xl shadow-lg p-2">
          <input
            type="text"
            autoFocus
            placeholder="Search teams or people..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full px-2.5 py-1.5 text-sm border border-border rounded-lg bg-white focus:outline-none focus:border-ink/40 focus:ring-1 focus:ring-ink/10 placeholder:text-muted mb-1"
          />
          <ul className="max-h-64 overflow-y-auto">
            {popoverTeams.length === 0 &&
              popoverUsers.length === 0 &&
              popoverContacts.length === 0 && (
                <li className="px-2 py-2 text-xs text-muted italic">No matches.</li>
              )}

            {popoverTeams.length > 0 && (
              <li className="px-2 pt-1.5 pb-1 text-[10px] font-medium text-muted uppercase tracking-wider">
                Teams
              </li>
            )}
            {popoverTeams.map((t) => {
              const active = value === `${TEAM_PREFIX}${t.id}`
              return (
                <li key={t.id}>
                  <button
                    onClick={() => select(`${TEAM_PREFIX}${t.id}`)}
                    className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-warm text-left"
                  >
                    <TeamAvatar name={t.name} size="sm" />
                    <span className="text-sm text-ink truncate flex-1">{t.name}</span>
                    {active && <CheckIcon />}
                  </button>
                </li>
              )
            })}

            {popoverUsers.length > 0 && (
              <li className="px-2 pt-1.5 pb-1 text-[10px] font-medium text-muted uppercase tracking-wider">
                People
              </li>
            )}
            {popoverUsers.map((u) => {
              const active = value === u.id
              return (
                <li key={u.id}>
                  <button
                    onClick={() => select(u.id)}
                    className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-warm text-left"
                  >
                    <UserAvatar name={`${u.firstName} ${u.lastName}`} src={u.avatarUrl} size="sm" />
                    <span className="text-sm text-ink truncate flex-1">
                      {u.firstName} {u.lastName}
                    </span>
                    {active && <CheckIcon />}
                  </button>
                </li>
              )
            })}
            {popoverContacts.length > 0 && (
              <li className="px-2 pt-1.5 pb-1 text-[10px] font-medium text-muted uppercase tracking-wider">
                Client contacts
              </li>
            )}
            {popoverContacts.map((contact) => {
              const id = `${CONTACT_PREFIX}${contact.id}`
              const active = value === id
              return (
                <li key={contact.id}>
                  <button
                    onClick={() => select(id)}
                    className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-warm text-left"
                  >
                    <UserAvatar name={contact.name} size="sm" />
                    <span className="text-sm text-ink truncate flex-1">{contact.name}</span>
                    {active && <CheckIcon />}
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </div>
  )
}

function CheckIcon() {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="text-ink"
    >
      <polyline points="20 6 9 17 4 12" />
    </svg>
  )
}
