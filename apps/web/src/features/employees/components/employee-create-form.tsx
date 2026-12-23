import { EmployeeOptionSelect } from './employee-option-select'
import { SelectMenu } from '@/shared/components/select-menu'
import { EMPLOYMENT_STATUS_OPTIONS, EMPLOYMENT_TYPE_OPTIONS } from '../lib/employment-options'
import { DateInput } from '@/shared/components/date-time-picker/date-input'
import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { FormField } from './form-field'
import { extractErrorMessage } from '@/shared/lib/api'
import { UserSelect } from '@/shared/components/user-select'
import { useCreateEmployee } from '../api/employees'
import type {
  EmployeeCreateInput,
  EmployeeEmploymentStatus,
  EmployeeEmploymentType,
  EmployeeRecord,
} from '../types'

type UserOption = { id: string; firstName: string; lastName: string; designation?: string | null }
const today = new Date().toISOString().slice(0, 10)
const inputClass = 'w-full rounded-lg border border-border bg-white px-3 py-2 text-sm text-ink'

const initialState = (userId: string) => ({
  userId,
  employeeCode: '',
  cnic: '',
  ntn: '',
  joiningDate: today,
  department: '',
  designation: '',
  employmentType: 'PERMANENT' as EmployeeEmploymentType,
  employmentStatus: 'ACTIVE' as EmployeeEmploymentStatus,
  address: '',
  emergencyContactName: '',
  emergencyContactPhone: '',
  reportsToId: '',
})

export function EmployeeCreateForm({
  users,
  colleagues,
  onDone,
}: {
  users: UserOption[]
  colleagues: EmployeeRecord[]
  onDone: () => void
}) {
  const [value, setValue] = useState(() => ({
    ...initialState(users[0]?.id ?? ''),
    designation: users[0]?.designation ?? '',
  }))
  const mutation = useCreateEmployee()
  const selectedUser = users.find((user) => user.id === value.userId) ?? null
  const managerOptions = colleagues
    .filter((candidate) => candidate.user.status === 'ACTIVE')
    .map((candidate) => ({
      id: candidate.id,
      firstName: candidate.user.firstName,
      lastName: candidate.user.lastName,
      avatarUrl: candidate.user.avatarUrl,
    }))
  const assignedManager = colleagues.find((candidate) => candidate.id === value.reportsToId)
  const optional = (text: string) => (text.trim() ? text.trim() : null)
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const input: EmployeeCreateInput = {
      userId: value.userId,
      employeeCode: value.employeeCode,
      cnic: optional(value.cnic),
      ntn: optional(value.ntn),
      joiningDate: value.joiningDate || null,
      department: optional(value.department),
      designation:
        value.designation === (selectedUser?.designation ?? '')
          ? undefined
          : optional(value.designation),
      employmentType: value.employmentType,
      employmentStatus: value.employmentStatus,
      address: optional(value.address),
      emergencyContactName: optional(value.emergencyContactName),
      emergencyContactPhone: optional(value.emergencyContactPhone),
      reportsToId: value.reportsToId || null,
    }
    mutation.mutate(input, {
      onSuccess: () => {
        toast.success('Employee record created')
        onDone()
      },
      onError: (error) => toast.error(extractErrorMessage(error, 'Could not create employee')),
    })
  }

  return (
    <form onSubmit={submit} className="space-y-6 rounded-xl border border-border bg-white p-5">
      <FormSection
        title="Personal information"
        description="Internal employee identity and contact record."
      >
        <FormField label="Employee account">
          <div className="rounded-lg border border-border px-3 py-2">
            <UserSelect
              value={selectedUser}
              getUsers={() => users}
              onChange={(userId) =>
                setValue({
                  ...value,
                  userId: userId ?? '',
                  designation: users.find((user) => user.id === userId)?.designation ?? '',
                })
              }
              placeholder="Choose employee"
              triggerClassName="w-full text-sm"
            />
          </div>
        </FormField>
        <FormField label="Employee code" hint="Unique internal HR identifier.">
          <input
            required
            value={value.employeeCode}
            onChange={(event) => setValue({ ...value, employeeCode: event.target.value })}
            placeholder="SPX001"
            className={inputClass}
          />
        </FormField>
        <FormField label="CNIC" hint="Optional record-only identity field.">
          <input
            value={value.cnic}
            onChange={(event) => setValue({ ...value, cnic: event.target.value })}
            placeholder="35202-1234567-1"
            className={inputClass}
          />
        </FormField>
        <FormField label="NTN" hint="Optional record-only tax identity field.">
          <input
            value={value.ntn}
            onChange={(event) => setValue({ ...value, ntn: event.target.value })}
            className={inputClass}
          />
        </FormField>
        <FormField label="Address">
          <input
            value={value.address}
            onChange={(event) => setValue({ ...value, address: event.target.value })}
            className={inputClass}
          />
        </FormField>
      </FormSection>

      <FormSection title="Employment" description="Current HR classification and joining details.">
        <FormField label="Joining date">
          <DateInput
            type="date"
            value={value.joiningDate}
            onChange={(event) => setValue({ ...value, joiningDate: event.target.value })}
            className={inputClass}
          />
        </FormField>
        <FormField label="Department">
          <EmployeeOptionSelect
            kind="DEPARTMENT"
            value={value.department}
            onChange={(department) => setValue({ ...value, department })}
          />
        </FormField>
        <FormField label="Designation">
          <EmployeeOptionSelect
            kind="DESIGNATION"
            value={value.designation}
            onChange={(designation) => setValue({ ...value, designation })}
          />
        </FormField>
        <FormField
          label="Reports to"
          hint="Drives who must approve this employee's leave requests."
        >
          <div className="rounded-lg border border-border px-3 py-2">
            <UserSelect
              value={
                assignedManager
                  ? {
                      id: assignedManager.id,
                      firstName: assignedManager.user.firstName,
                      lastName: assignedManager.user.lastName,
                      avatarUrl: assignedManager.user.avatarUrl,
                    }
                  : null
              }
              getUsers={() => managerOptions}
              onChange={(id) => setValue({ ...value, reportsToId: id ?? '' })}
              placeholder="No manager"
              triggerClassName="w-full text-sm"
            />
          </div>
        </FormField>
        <FormField label="Employment type">
          <SelectMenu
            ariaLabel="Employment type"
            value={value.employmentType}
            options={EMPLOYMENT_TYPE_OPTIONS}
            onChange={(v) => setValue({ ...value, employmentType: v })}
            className="w-full"
          />
        </FormField>
        <FormField label="Employment status">
          <SelectMenu
            ariaLabel="Employment status"
            value={value.employmentStatus}
            options={EMPLOYMENT_STATUS_OPTIONS}
            onChange={(v) => setValue({ ...value, employmentStatus: v })}
            className="w-full"
          />
        </FormField>
      </FormSection>

      <FormSection title="Emergency contact" description="Optional internal contact details.">
        <FormField label="Contact name">
          <input
            value={value.emergencyContactName}
            onChange={(event) => setValue({ ...value, emergencyContactName: event.target.value })}
            className={inputClass}
          />
        </FormField>
        <FormField label="Contact phone">
          <input
            value={value.emergencyContactPhone}
            onChange={(event) => setValue({ ...value, emergencyContactPhone: event.target.value })}
            className={inputClass}
          />
        </FormField>
      </FormSection>

      <div className="flex justify-end gap-2 border-t border-border pt-5">
        <button
          type="button"
          onClick={onDone}
          className="rounded-lg border border-border px-4 py-2 text-sm"
        >
          Cancel
        </button>
        <button
          disabled={mutation.isPending || !value.userId}
          className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
        >
          Create employee
        </button>
      </div>
    </form>
  )
}

function FormSection({
  title,
  description,
  children,
}: {
  title: string
  description: string
  children: React.ReactNode
}) {
  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-sm font-semibold text-ink">{title}</h2>
        <p className="text-xs text-muted">{description}</p>
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">{children}</div>
    </section>
  )
}
