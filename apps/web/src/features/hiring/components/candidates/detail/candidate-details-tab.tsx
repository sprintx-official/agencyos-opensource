import { Money, useHideFinance } from '@/shared/components/money'
import { extractErrorMessage } from '@/shared/lib/api'
import { toast } from 'sonner'
import { useUpdateCandidate } from '../../../api'
import type { CandidateBody } from '../../../api'
import type { CandidateDTO } from '../../../types'
import { SectionTitle } from './candidate-detail-parts'
import { EDUCATION_DEGREE_OPTIONS } from '@agencyos/types'
import { educationDegreeLabel } from './candidate-detail-utils'
import { EditableInfoRow } from './editable-info-row'

interface Props {
  candidate: CandidateDTO
  isManager: boolean
}

export function CandidateDetailsTab({ candidate, isManager }: Props) {
  const updateCandidate = useUpdateCandidate()
  const hideFinance = useHideFinance()
  const hasApplicationEmail = Boolean(
    candidate.applicationEmailSubject ||
    candidate.applicationEmailReceivedAt ||
    candidate.applicationMessage,
  )

  const save = (field: keyof CandidateBody) => async (value: string | number | null) => {
    try {
      await updateCandidate.mutateAsync({ id: candidate.id, body: { [field]: value } })
    } catch (error) {
      toast.error(extractErrorMessage(error, 'Failed to update candidate'))
      throw error
    }
  }

  return (
    <div className="space-y-4">
      <section>
        <SectionTitle>Basic info</SectionTitle>
        <div className="space-y-1.5">
          <EditableInfoRow
            label="Email"
            value={candidate.email}
            type="email"
            editable={isManager}
            validate={validateEmail}
            onSave={save('email')}
          />
          <EditableInfoRow
            label="Phone"
            value={candidate.phone}
            editable={isManager}
            onSave={save('phone')}
          />
          <EditableInfoRow
            label="City"
            value={candidate.city}
            editable={isManager}
            onSave={save('city')}
          />
        </div>
      </section>

      <section className="border-t border-border pt-4">
        <SectionTitle>Professional</SectionTitle>
        <div className="space-y-1.5">
          <EditableInfoRow
            label="Current"
            value={candidate.currentPosition}
            editable={isManager}
            onSave={save('currentPosition')}
          />
          <EditableInfoRow
            label="Company"
            value={candidate.currentCompany}
            editable={isManager}
            onSave={save('currentCompany')}
          />
          <EditableInfoRow
            label="Experience"
            value={candidate.experienceYears}
            renderValue={(value) =>
              value != null ? `${value} years` : <span className="text-muted/60">—</span>
            }
            type="number"
            editable={isManager}
            min={0}
            max={80}
            validate={integerRange(0, 80, 'Enter between 0 and 80 years')}
            onSave={save('experienceYears')}
          />
          <EditableInfoRow
            label="Notice"
            value={candidate.noticePeriod}
            editable={isManager}
            onSave={save('noticePeriod')}
          />
        </div>
      </section>

      <section className="border-t border-border pt-4">
        <SectionTitle>Education</SectionTitle>
        <div className="space-y-1.5">
          <EditableInfoRow
            label="Institute"
            value={candidate.institute}
            editable={isManager}
            onSave={save('institute')}
          />
          <EditableInfoRow
            label="Degree"
            value={candidate.educationLevel}
            renderValue={(value) =>
              typeof value === 'string' ? (
                educationDegreeLabel(value)
              ) : (
                <span className="text-muted/60">—</span>
              )
            }
            type="select"
            searchableSelect
            editable={isManager}
            options={EDUCATION_DEGREE_OPTIONS}
            onSave={save('educationLevel')}
          />
          <EditableInfoRow
            label="Year"
            value={candidate.graduationYear}
            type="number"
            editable={isManager}
            min={1950}
            max={2100}
            validate={integerRange(1950, 2100, 'Enter a year between 1950 and 2100')}
            onSave={save('graduationYear')}
          />
        </div>
      </section>

      {hasApplicationEmail && (
        <section className="border-t border-border pt-4">
          <SectionTitle>Application email</SectionTitle>
          <div className="space-y-2">
            {candidate.applicationEmailSubject && (
              <p className="text-sm font-medium text-ink">{candidate.applicationEmailSubject}</p>
            )}
            {candidate.applicationEmailReceivedAt && (
              <time
                dateTime={candidate.applicationEmailReceivedAt}
                className="block text-xs text-muted"
              >
                Received {new Date(candidate.applicationEmailReceivedAt).toLocaleString()}
              </time>
            )}
            {candidate.applicationMessage && (
              <p className="whitespace-pre-wrap break-words text-sm leading-6 text-ink">
                {candidate.applicationMessage}
              </p>
            )}
          </div>
        </section>
      )}

      {isManager && (
        <section className="border-t border-border pt-4">
          <SectionTitle>Compensation</SectionTitle>
          <div className="space-y-1.5">
            <EditableInfoRow
              label="Current salary"
              value={candidate.currentSalary}
              renderValue={(value) => (
                <Money amount={value} format={(n) => String(n)} fallback="—" />
              )}
              type="number"
              editable={!hideFinance}
              readOnlyTitle={hideFinance ? 'Finance is hidden' : undefined}
              min={0}
              validate={nonNegativeInteger}
              onSave={save('currentSalary')}
            />
            <EditableInfoRow
              label="Expected salary"
              value={candidate.expectedSalary}
              renderValue={(value) => (
                <Money amount={value} format={(n) => String(n)} fallback="—" />
              )}
              type="number"
              editable={!hideFinance}
              readOnlyTitle={hideFinance ? 'Finance is hidden' : undefined}
              min={0}
              validate={nonNegativeInteger}
              onSave={save('expectedSalary')}
            />
            <EditableInfoRow
              label="Part-time"
              value={candidate.expectedSalaryPartTime}
              renderValue={(value) => (
                <Money amount={value} format={(n) => String(n)} fallback="—" />
              )}
              type="number"
              editable={!hideFinance}
              readOnlyTitle={hideFinance ? 'Finance is hidden' : undefined}
              min={0}
              validate={nonNegativeInteger}
              onSave={save('expectedSalaryPartTime')}
            />
          </div>
        </section>
      )}
    </div>
  )
}

function validateEmail(value: string) {
  if (!value || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return null
  return 'Enter a valid email'
}

function integerRange(min: number, max: number, message: string) {
  return (value: string) => {
    if (!value) return null
    const number = Number(value)
    return Number.isInteger(number) && number >= min && number <= max ? null : message
  }
}

const nonNegativeInteger = integerRange(
  0,
  Number.MAX_SAFE_INTEGER,
  'Enter a non-negative whole number',
)
