import { EmployeeOptionSelect } from './employee-option-select'
import { SelectMenu } from '@/shared/components/select-menu'
import { EMPLOYMENT_STATUS_OPTIONS, EMPLOYMENT_TYPE_OPTIONS } from '../lib/employment-options'
import { DateInput } from '@/shared/components/date-time-picker/date-input'
import { useId, useState, type FormEvent, type ReactNode } from 'react'
import { BriefcaseBusiness, ContactRound, FileText, Link2, PhoneCall } from 'lucide-react'
import { toast } from 'sonner'
import { FormField } from './form-field'
import { extractErrorMessage } from '@/shared/lib/api'
import { useAuthStore } from '@/shared/lib/auth'
import { UserSelect } from '@/shared/components/user-select'
import { useEmployees, useUpdateEmployee } from '../api/employees'
import type { EmployeeRecord, EmployeeUserOption } from '../types'

const inputClass =
  'min-h-11 w-full min-w-0 scroll-mt-28 rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink transition-colors hover:border-muted/45 focus-visible:border-accent focus-visible:outline-2 focus-visible:outline-accent/20'
const selectClass = 'min-h-11 w-full min-w-0! scroll-mt-28'
const dateValue = (value: string | null) => value?.slice(0, 10) ?? ''

export function EmployeeEditForm({
  employee,
  users,
  onDone,
}: {
  employee: EmployeeRecord
  users: EmployeeUserOption[]
  onDone: () => void
}) {
  const [value, setValue] = useState({
    userId: employee.userId,
    firstName: employee.user.firstName,
    lastName: employee.user.lastName,
    email: employee.user.email,
    phone: employee.user.phone ?? '',
    designation: employee.user.designation ?? '',
    employeeCode: employee.employeeCode,
    cnic: employee.cnic ?? '',
    ntn: employee.ntn ?? '',
    joiningDate: dateValue(employee.joiningDate),
    department: employee.department ?? '',
    employmentType: employee.employmentType,
    employmentStatus: employee.employmentStatus,
    address: employee.address ?? '',
    emergencyContactName: employee.emergencyContactName ?? '',
    emergencyContactPhone: employee.emergencyContactPhone ?? '',
    reportsToId: employee.reportsToId ?? '',
  })
  const colleagues = useEmployees()
  const managerOptions = (colleagues.data ?? [])
    .filter((candidate) => candidate.id !== employee.id && candidate.user.status === 'ACTIVE')
    .map((candidate) => ({
      id: candidate.id,
      firstName: candidate.user.firstName,
      lastName: candidate.user.lastName,
      avatarUrl: candidate.user.avatarUrl,
    }))
  const assignedManager = (colleagues.data ?? []).find(
    (candidate) => candidate.id === value.reportsToId,
  )
  const mutation = useUpdateEmployee(employee.userId)
  const viewerRole = useAuthStore((state) => state.user?.role)
  const linkedRole =
    value.userId === employee.userId
      ? employee.user.role
      : users.find((user) => user.id === value.userId)?.role
  const emailLocked = linkedRole === 'OWNER' && viewerRole !== 'OWNER'
  const nullable = (text: string) => (text.trim() ? text.trim() : null)
  const userOptions = users.map((user) => ({
    value: user.id,
    label: `${user.firstName} ${user.lastName} · ${user.email}`,
  }))
  const selectUser = (userId: string) => {
    const user = users.find((candidate) => candidate.id === userId)
    if (!user) return
    setValue({
      ...value,
      userId,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      phone: user.phone ?? '',
      designation: user.designation ?? '',
    })
  }
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    mutation.mutate(
      {
        ...value,
        phone: nullable(value.phone),
        designation: nullable(value.designation),
        cnic: nullable(value.cnic),
        ntn: nullable(value.ntn),
        joiningDate: value.joiningDate || null,
        department: nullable(value.department),
        address: nullable(value.address),
        emergencyContactName: nullable(value.emergencyContactName),
        emergencyContactPhone: nullable(value.emergencyContactPhone),
        reportsToId: value.reportsToId || null,
      },
      {
        onSuccess: () => {
          toast.success('Employee information updated')
          onDone()
        },
        onError: (error) => toast.error(extractErrorMessage(error, 'Could not update employee')),
      },
    )
  }

  return (
    <form onSubmit={submit} aria-busy={mutation.isPending}>
      <div className="sticky top-0 z-10 mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-panel px-4 py-3 shadow-sm sm:px-5">
        <h2 className="text-base font-semibold text-ink sm:text-lg">Edit employee</h2>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onDone}
            className="min-h-10 rounded-lg px-3 text-sm font-medium text-muted hover:bg-surface hover:text-ink focus-visible:outline-2 focus-visible:outline-accent"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={mutation.isPending}
            className="min-h-10 rounded-lg bg-ink px-3.5 text-sm font-medium text-panel hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-50"
          >
            {mutation.isPending ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <div className="grid min-w-0 gap-4">
          <FieldSection
            title="Personal details"
            icon={<ContactRound aria-hidden="true" className="size-4" />}
          >
            <FormField label="First name">
              <input
                required
                value={value.firstName}
                onChange={(event) => setValue({ ...value, firstName: event.target.value })}
                className={inputClass}
              />
            </FormField>
            <FormField label="Last name">
              <input
                required
                value={value.lastName}
                onChange={(event) => setValue({ ...value, lastName: event.target.value })}
                className={inputClass}
              />
            </FormField>
            <FormField label="Email">
              <input
                required
                type="email"
                value={value.email}
                onChange={(event) => setValue({ ...value, email: event.target.value })}
                readOnly={emailLocked}
                title={emailLocked ? "Only owners can change an owner's email" : undefined}
                className={`${inputClass} read-only:cursor-not-allowed read-only:text-muted`}
              />
            </FormField>
            <FormField label="Phone">
              <input
                type="tel"
                value={value.phone}
                onChange={(event) => setValue({ ...value, phone: event.target.value })}
                className={inputClass}
              />
            </FormField>
          </FieldSection>
          <FieldSection
            title="Employment"
            icon={<BriefcaseBusiness aria-hidden="true" className="size-4" />}
          >
            <FormField label="Employee code">
              <input
                required
                value={value.employeeCode}
                onChange={(event) => setValue({ ...value, employeeCode: event.target.value })}
                className={inputClass}
              />
            </FormField>
            <FormField label="Joining date">
              <DateInput
                type="date"
                value={value.joiningDate}
                onChange={(event) => setValue({ ...value, joiningDate: event.target.value })}
                className={inputClass}
              />
            </FormField>
            <FormField label="Designation">
              <EmployeeOptionSelect
                kind="DESIGNATION"
                value={value.designation}
                onChange={(designation) => setValue({ ...value, designation })}
                className={selectClass}
              />
            </FormField>
            <FormField label="Department">
              <EmployeeOptionSelect
                kind="DEPARTMENT"
                value={value.department}
                onChange={(department) => setValue({ ...value, department })}
                className={selectClass}
              />
            </FormField>
            <FormField label="Employment type">
              <SelectMenu
                ariaLabel="Employment type"
                value={value.employmentType}
                options={EMPLOYMENT_TYPE_OPTIONS}
                onChange={(v) => setValue({ ...value, employmentType: v })}
                className={selectClass}
              />
            </FormField>
            <FormField label="Employment status">
              <SelectMenu
                ariaLabel="Employment status"
                value={value.employmentStatus}
                options={EMPLOYMENT_STATUS_OPTIONS}
                onChange={(v) => setValue({ ...value, employmentStatus: v })}
                className={selectClass}
              />
            </FormField>
            <FormField
              label="Reports to"
              className="sm:col-span-2"
              hint="This manager reviews the employee’s leave requests."
            >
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
                ariaLabel="Reports to"
                placeholder="No manager assigned"
                triggerClassName="mx-0! min-h-11 scroll-mt-28 rounded-lg border border-border bg-surface px-3"
              />
            </FormField>
          </FieldSection>
        </div>
        <div className="grid min-w-0 gap-4">
          <FieldSection
            title="Identity and address"
            icon={<FileText aria-hidden="true" className="size-4" />}
          >
            <FormField label="CNIC">
              <input
                value={value.cnic}
                onChange={(event) => setValue({ ...value, cnic: event.target.value })}
                className={inputClass}
              />
            </FormField>
            <FormField label="NTN">
              <input
                value={value.ntn}
                onChange={(event) => setValue({ ...value, ntn: event.target.value })}
                className={inputClass}
              />
            </FormField>
            <FormField label="Address" className="sm:col-span-2">
              <textarea
                rows={3}
                value={value.address}
                onChange={(event) => setValue({ ...value, address: event.target.value })}
                className={`${inputClass} resize-y`}
              />
            </FormField>
          </FieldSection>
          <FieldSection
            title="Emergency contact"
            icon={<PhoneCall aria-hidden="true" className="size-4" />}
          >
            <FormField label="Contact name">
              <input
                value={value.emergencyContactName}
                onChange={(event) =>
                  setValue({ ...value, emergencyContactName: event.target.value })
                }
                className={inputClass}
              />
            </FormField>
            <FormField label="Contact phone">
              <input
                type="tel"
                value={value.emergencyContactPhone}
                onChange={(event) =>
                  setValue({ ...value, emergencyContactPhone: event.target.value })
                }
                className={inputClass}
              />
            </FormField>
          </FieldSection>
          <FieldSection title="Account link" icon={<Link2 aria-hidden="true" className="size-4" />}>
            <FormField label="Linked user account" className="sm:col-span-2">
              <SelectMenu
                ariaLabel="Linked user account"
                value={value.userId}
                options={userOptions}
                onChange={selectUser}
                className={selectClass}
                searchable
              />
            </FormField>
          </FieldSection>
        </div>
      </div>
    </form>
  )
}

function FieldSection({
  title,
  icon,
  children,
}: {
  title: string
  icon: ReactNode
  children: ReactNode
}) {
  const titleId = useId()
  return (
    <section aria-labelledby={titleId} className="min-w-0 rounded-xl border border-border bg-panel">
      <h3
        id={titleId}
        className="flex items-center gap-2 border-b border-border px-4 py-2 text-sm font-semibold text-ink sm:px-5 sm:text-base"
      >
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-surface text-muted">
          {icon}
        </span>
        {title}
      </h3>
      <div className="grid gap-x-4 gap-y-4 px-4 py-4 sm:grid-cols-[repeat(2,minmax(0,1fr))] sm:px-5 sm:py-5">
        {children}
      </div>
    </section>
  )
}
