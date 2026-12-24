import { useState, type ReactNode } from 'react'
import { BriefcaseBusiness, ContactRound, FileText, PencilLine, PhoneCall } from 'lucide-react'
import { roleLabel } from '@/shared/lib/constants'
import { formatDateOnly } from '@/shared/lib/date-only'
import { EMPLOYMENT_TYPE_OPTIONS } from '../lib/employment-options'
import { EmployeeShift } from './employee-shift'
import { EmployeeEditForm } from './employee-edit-form'
import type { EmployeeRecord, EmployeeUserOption } from '../types'

export function EmployeeDetail({
  employee,
  users,
}: {
  employee: EmployeeRecord
  users: EmployeeUserOption[]
}) {
  const [editing, setEditing] = useState(false)
  if (editing) {
    return <EmployeeEditForm employee={employee} users={users} onDone={() => setEditing(false)} />
  }

  const {
    user,
    joiningDate,
    reportsTo,
    cnic,
    ntn,
    address,
    emergencyContactName,
    emergencyContactPhone,
  } = employee
  const manager = reportsTo?.user
  const employmentType = EMPLOYMENT_TYPE_OPTIONS.find(
    ({ value }) => value === employee.employmentType,
  )?.label
  const joiningDateLabel = formatDateOnly(
    joiningDate,
    { day: 'numeric', month: 'short', year: 'numeric' },
    'en-GB',
  )

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <div className="grid min-w-0 gap-4">
        <ProfileSection
          title="Employment"
          icon={<BriefcaseBusiness className="size-4" aria-hidden="true" />}
          action={
            <button
              data-manage="employees"
              type="button"
              onClick={() => setEditing(true)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-xs font-medium text-ink hover:bg-surface focus-visible:outline-2 focus-visible:outline-accent sm:text-sm"
            >
              <PencilLine className="size-3.5" aria-hidden="true" />
              Edit details
            </button>
          }
        >
          <dl className="grid grid-cols-2 gap-x-4 gap-y-4">
            <Definition label="Employment type">{employmentType}</Definition>
            <Definition label="Joining date" empty="No date on file">
              {joiningDateLabel}
            </Definition>
            <Definition label="Department">{employee.department}</Definition>
            <Definition label="Reports to" empty="No manager assigned">
              {manager && `${manager.firstName} ${manager.lastName}`}
            </Definition>
            <EmployeeShift key={user.id} user={user} />
            <Definition label="App role">
              {roleLabel[user.role as keyof typeof roleLabel] ?? user.role}
            </Definition>
          </dl>
        </ProfileSection>

        <ProfileSection
          title="Identity and address"
          icon={<FileText className="size-4" aria-hidden="true" />}
        >
          {cnic || ntn || address ? (
            <dl className="grid grid-cols-2 gap-x-4 gap-y-4">
              <Definition label="CNIC">{cnic}</Definition>
              <Definition label="NTN">{ntn}</Definition>
              <Definition label="Address" wide>
                {address}
              </Definition>
            </dl>
          ) : (
            <p className="text-sm text-muted">No identity or address details on file.</p>
          )}
        </ProfileSection>
      </div>

      <div className="grid min-w-0 gap-4">
        <ProfileSection
          title="Contact"
          icon={<ContactRound className="size-4" aria-hidden="true" />}
        >
          <dl className="grid gap-4">
            <Definition label="Work email">
              <a className="hover:underline" href={`mailto:${user.email}`}>
                {user.email}
              </a>
            </Definition>
            <Definition label="Phone" empty="No phone number on file">
              {user.phone && (
                <a className="hover:underline" href={`tel:${user.phone}`}>
                  {user.phone}
                </a>
              )}
            </Definition>
          </dl>
        </ProfileSection>

        <ProfileSection
          title="Emergency contact"
          icon={<PhoneCall className="size-4" aria-hidden="true" />}
        >
          {emergencyContactName || emergencyContactPhone ? (
            <dl className="grid gap-4">
              <Definition label="Name">{emergencyContactName}</Definition>
              <Definition label="Phone">
                {emergencyContactPhone && (
                  <a className="hover:underline" href={`tel:${emergencyContactPhone}`}>
                    {emergencyContactPhone}
                  </a>
                )}
              </Definition>
            </dl>
          ) : (
            <p className="text-sm text-muted">No emergency contact on file.</p>
          )}
        </ProfileSection>
      </div>
    </div>
  )
}

function ProfileSection({
  title,
  icon,
  action,
  children,
}: {
  title: string
  icon: ReactNode
  action?: ReactNode
  children: ReactNode
}) {
  return (
    <section className="min-w-0 rounded-xl border border-border bg-panel">
      <div className="flex min-h-14 items-center justify-between gap-2 border-b border-border px-4 py-2 sm:px-5">
        <h2 className="flex min-w-0 items-center gap-2 text-sm font-semibold text-ink sm:text-base">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-surface text-muted">
            {icon}
          </span>
          {title}
        </h2>
        {action}
      </div>
      <div className="px-4 py-4 sm:px-5 sm:py-5">{children}</div>
    </section>
  )
}

function Definition({
  label,
  children,
  empty = 'Not set',
  wide = false,
}: {
  label: string
  children: ReactNode
  empty?: string
  wide?: boolean
}) {
  return (
    <div className={wide ? 'col-span-2 min-w-0' : 'min-w-0'}>
      <dt className="text-xs font-medium text-muted">{label}</dt>
      <dd
        className={`mt-1 wrap-break-word text-sm ${children ? 'font-medium text-ink' : 'text-muted'}`}
      >
        {children || empty}
      </dd>
    </div>
  )
}
