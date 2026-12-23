import type { ComponentProps } from 'react'
import { CreatableSelect } from '@/shared/components/creatable-select'
import { inputClass, labelClass } from '@/shared/lib/constants'
import type { MeetingFormValues } from './meeting-form-values'
import { MeetingParticipantPicker } from './meeting-participant-picker'

type ParticipantProps = ComponentProps<typeof MeetingParticipantPicker>
type EntityOptions = ComponentProps<typeof CreatableSelect>['options']

export function OneOffMeetingFields({
  form,
  clientOptions,
  projectOptions,
  users,
  contacts,
  participants,
  onMeetingLinkChange,
  onClientChange,
  onProjectChange,
  onParticipantsChange,
}: {
  form: Pick<MeetingFormValues, 'meetingLink' | 'accountId' | 'projectId'>
  clientOptions: EntityOptions
  projectOptions: EntityOptions
  users: ParticipantProps['users']
  contacts: ParticipantProps['contacts']
  participants: ParticipantProps['participants']
  onMeetingLinkChange: (value: string) => void
  onClientChange: (value: string) => void
  onProjectChange: (value: string) => void
  onParticipantsChange: ParticipantProps['onChange']
}) {
  return (
    <>
      <div>
        <label className={labelClass}>
          Meeting Link{' '}
          <span className="normal-case tracking-normal font-normal text-muted/50">(optional)</span>
        </label>
        <input
          type="url"
          placeholder="https://zoom.us/j/..."
          value={form.meetingLink}
          onChange={(e) => onMeetingLinkChange(e.target.value)}
          className={inputClass}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className={labelClass}>
            Client{' '}
            <span className="normal-case tracking-normal font-normal text-muted/50">
              (optional)
            </span>
          </label>
          <CreatableSelect
            options={clientOptions}
            value={form.accountId}
            onChange={onClientChange}
            placeholder="No client"
          />
        </div>
        <div>
          <label className={labelClass}>
            Project{' '}
            <span className="normal-case tracking-normal font-normal text-muted/50">
              (optional)
            </span>
          </label>
          <CreatableSelect
            options={projectOptions}
            value={form.projectId}
            onChange={onProjectChange}
            placeholder="No project"
          />
        </div>
      </div>

      <MeetingParticipantPicker
        users={users}
        contacts={contacts}
        accountId={form.accountId}
        participants={participants}
        onChange={onParticipantsChange}
      />
    </>
  )
}
