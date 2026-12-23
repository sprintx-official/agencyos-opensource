import { SelectMenu } from '@/shared/components/select-menu'
import { CandidateFormField } from './candidate-form-field'
import type { FormState, TextFieldRenderer } from './candidate-form-drawer'

interface Props {
  status: string
  errors: Partial<Record<keyof FormState, string>>
  statusOptions: { value: string; label: string }[]
  onStatusChange: (value: string) => void
  text: TextFieldRenderer
}

export function CandidateSalaryFields({
  status,
  errors,
  statusOptions,
  onStatusChange,
  text,
}: Props) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <CandidateFormField label="Current Salary" error={errors.currentSalary}>
        {text('currentSalary', { type: 'number', min: 0, placeholder: 'e.g. 150000' })}
      </CandidateFormField>
      <CandidateFormField label="Expected Salary" error={errors.expectedSalary}>
        {text('expectedSalary', { type: 'number', min: 0, placeholder: 'e.g. 200000' })}
      </CandidateFormField>
      <CandidateFormField label="Expected Salary (Part-Time)" error={errors.expectedSalaryPartTime}>
        {text('expectedSalaryPartTime', {
          type: 'number',
          min: 0,
          placeholder: 'e.g. 100000',
        })}
      </CandidateFormField>
      <CandidateFormField label="Status">
        <SelectMenu
          value={status}
          options={statusOptions}
          onChange={onStatusChange}
          ariaLabel="Status"
          className="w-full"
        />
      </CandidateFormField>
    </div>
  )
}
