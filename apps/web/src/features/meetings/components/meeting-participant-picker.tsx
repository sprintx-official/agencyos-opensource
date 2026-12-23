import { useState } from 'react'
import { SelectMenu } from '@/shared/components/select-menu'
import type { AccountContactOption, UserOption } from '../types'
import {
  dedupeMeetingParticipants,
  meetingParticipantKey,
  type MeetingParticipantDraft,
} from './meeting-participant-values'

interface MeetingParticipantPickerProps {
  users: UserOption[]
  contacts: AccountContactOption[]
  accountId: string
  participants: MeetingParticipantDraft[]
  onChange: (participants: MeetingParticipantDraft[]) => void
}

export function MeetingParticipantPicker({
  users,
  contacts,
  accountId,
  participants,
  onChange,
}: MeetingParticipantPickerProps) {
  const [externalName, setExternalName] = useState('')
  const selected = new Set(participants.map(meetingParticipantKey))

  function add(participant: MeetingParticipantDraft) {
    onChange(dedupeMeetingParticipants([...participants, participant]))
  }

  function remove(participant: MeetingParticipantDraft) {
    const key = meetingParticipantKey(participant)
    onChange(participants.filter((item) => meetingParticipantKey(item) !== key))
  }

  function addExternal() {
    const name = externalName.trim()
    if (!name) return
    add({ kind: 'external', externalName: name })
    setExternalName('')
  }

  return (
    <div className="space-y-3">
      <p className="text-[11px] text-muted uppercase tracking-wider font-medium">Participants</p>
      {participants.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {participants.map((participant) => {
            const key = meetingParticipantKey(participant)
            const name =
              participant.kind === 'external' ? participant.externalName : participant.name
            return (
              <button
                key={key}
                type="button"
                onClick={() => remove(participant)}
                title={`Remove ${name}`}
                className="flex items-center gap-1.5 rounded-full bg-warm px-2.5 py-1 text-xs text-ink hover:bg-border transition-colors"
              >
                {name}
                <span aria-hidden="true">×</span>
              </button>
            )
          })}
        </div>
      ) : (
        <p className="text-xs text-muted">No participants selected.</p>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <SelectMenu
          value=""
          ariaLabel="Add team participant"
          placeholder="Add team member…"
          searchable
          options={users
            .filter((user) => !selected.has(`user:${user.id}`))
            .map((user) => ({
              value: user.id,
              label: `${user.firstName} ${user.lastName}`.trim(),
            }))}
          onChange={(userId) => {
            const user = users.find((item) => item.id === userId)
            if (user) {
              add({
                kind: 'user',
                userId: user.id,
                name: `${user.firstName} ${user.lastName}`.trim(),
              })
            }
          }}
        />
        <SelectMenu
          value=""
          ariaLabel="Add client contact"
          placeholder={accountId ? 'Add client contact…' : 'Select a client first'}
          disabled={!accountId}
          options={contacts
            .filter((contact) => !selected.has(`contact:${contact.id}`))
            .map((contact) => ({ value: contact.id, label: contact.name }))}
          onChange={(contactId) => {
            const contact = contacts.find((item) => item.id === contactId)
            if (contact) {
              add({
                kind: 'contact',
                accountContactId: contact.id,
                accountId,
                name: contact.name,
              })
            }
          }}
        />
      </div>
      <div className="flex gap-2">
        <input
          type="text"
          value={externalName}
          onChange={(event) => setExternalName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault()
              addExternal()
            }
          }}
          placeholder="External participant name"
          className="h-9 flex-1 rounded-lg border border-border bg-white px-3 text-sm text-ink"
        />
        <button
          type="button"
          onClick={addExternal}
          disabled={!externalName.trim()}
          className="h-9 rounded-lg border border-border px-3 text-xs font-medium text-ink hover:bg-warm disabled:opacity-40"
        >
          Add
        </button>
      </div>
    </div>
  )
}
