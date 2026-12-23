import type { ColumnDef } from '@tanstack/react-table'
import { EDUCATION_DEGREE_OPTIONS } from '@agencyos/types'
import { EditableCell } from '@/features/accounts/components/editable-cell'
import { EditableNumberCell } from '@/features/projects/deliverables-list/cells'
import { SelectCell, type SelectOption } from '@/features/projects/deliverables-list/select-cells'
import { Money } from '@/shared/components/money'
import { CANDIDATE_KANBAN_COLUMNS, CANDIDATE_STATUS_TAG_COLORS } from '@/shared/lib/constants'
import { formatDate } from '@/shared/lib/format'
import type { CandidateBody } from '../../../api'
import type { CandidateDTO, CandidateStatus, EducationLevel, JobOpeningDTO } from '../../../types'
import { educationDegreeLabel, statusLabel } from '../detail/candidate-detail-utils'
import {
  CandidateActionsCell,
  CandidateLinkCell,
  EditWrap,
  LongTextCell,
  ReadOnlyValue,
} from './cells'
import type { CandidateFieldUpdate } from './column-types'

export interface BuildCandidateColumnsCtx {
  canManage: boolean
  onFieldUpdate: CandidateFieldUpdate
  onOpen: (candidate: CandidateDTO) => void
  onEdit: (candidate: CandidateDTO) => void
  onDelete: (candidate: CandidateDTO) => void
  getJobOpenings: () => JobOpeningDTO[]
}

type TextField =
  | 'name'
  | 'email'
  | 'phone'
  | 'city'
  | 'institute'
  | 'currentPosition'
  | 'currentCompany'
  | 'noticePeriod'

function meta(label: string, defaultVisible: boolean, defaultWidth: number, sortKey?: string) {
  return { label, defaultVisible, defaultWidth, sortKey }
}

function nullable(field: TextField, value: string): Partial<CandidateBody> {
  return { [field]: value.trim() || null }
}

function textColumn(
  ctx: BuildCandidateColumnsCtx,
  config: {
    id: TextField
    header: string
    visible: boolean
    width: number
    sortKey?: string
    required?: boolean
    type?: 'text' | 'email'
  },
): ColumnDef<CandidateDTO, unknown> {
  return {
    id: config.id,
    header: config.header,
    cell: ({ row }) => {
      const candidate = row.original
      const value = candidate[config.id] ?? ''
      return (
        <EditWrap editable={ctx.canManage} readOnly={value}>
          <EditableCell
            value={value}
            type={config.type}
            required={config.required}
            onSave={(next) =>
              ctx.onFieldUpdate(
                candidate.id,
                config.required ? { [config.id]: next } : nullable(config.id, next),
              )
            }
          />
        </EditWrap>
      )
    },
    meta: meta(config.header, config.visible, config.width, config.sortKey),
  }
}

function numberColumn(
  ctx: BuildCandidateColumnsCtx,
  config: {
    id:
      | 'experienceYears'
      | 'graduationYear'
      | 'currentSalary'
      | 'expectedSalary'
      | 'expectedSalaryPartTime'
    header: string
    visible: boolean
    width: number
    sortKey?: string
    salary?: boolean
  },
): ColumnDef<CandidateDTO, unknown> {
  return {
    id: config.id,
    header: config.header,
    cell: ({ row }) => {
      const candidate = row.original
      const value = candidate[config.id]
      const display = config.salary ? (
        <Money amount={value} format={(amount) => amount.toLocaleString()} fallback="—" />
      ) : config.id === 'experienceYears' && value != null ? (
        `${value} years`
      ) : (
        (value ?? '—')
      )
      return (
        <EditWrap editable={ctx.canManage} readOnly={display}>
          <EditableNumberCell
            value={value}
            integer
            mask={config.salary}
            onSave={(next) => ctx.onFieldUpdate(candidate.id, { [config.id]: next })}
          />
        </EditWrap>
      )
    },
    meta: {
      ...meta(config.header, config.visible, config.width, config.sortKey),
      align: 'right',
    },
  }
}

const STATUS_OPTIONS: SelectOption[] = CANDIDATE_KANBAN_COLUMNS.map((status) => ({
  value: status.id,
  label: status.label,
  badgeBg: CANDIDATE_STATUS_TAG_COLORS[status.id],
}))

const EDUCATION_OPTIONS: SelectOption[] = EDUCATION_DEGREE_OPTIONS.map(({ value, label }) => ({
  value,
  label,
}))

function jobOpeningOptions(candidate: CandidateDTO, openings: JobOpeningDTO[]): SelectOption[] {
  const options = openings.map((opening) => ({
    value: opening.id,
    label: `${opening.jobCode} - ${opening.positionTitle ?? 'Position'}`,
  }))
  if (
    candidate.appliedJobOpeningId &&
    !options.some((item) => item.value === candidate.appliedJobOpeningId)
  ) {
    options.unshift({
      value: candidate.appliedJobOpeningId,
      label: `${candidate.appliedJobOpeningCode ?? ''} - ${candidate.appliedJobOpeningTitle ?? 'Position'} (inactive)`,
    })
  }
  return options
}

function longTextColumn(
  ctx: BuildCandidateColumnsCtx,
  id: 'reasonToSwitch' | 'hrRemarks' | 'interviewerRemarks',
  header: string,
): ColumnDef<CandidateDTO, unknown> {
  return {
    id,
    header,
    cell: ({ row }) => (
      <EditWrap editable={ctx.canManage} readOnly={row.original[id]}>
        <LongTextCell
          value={row.original[id]}
          onSave={(value) => ctx.onFieldUpdate(row.original.id, { [id]: value })}
        />
      </EditWrap>
    ),
    meta: meta(header, false, 240),
  }
}

export function buildCandidateColumns(
  ctx: BuildCandidateColumnsCtx,
): ColumnDef<CandidateDTO, unknown>[] {
  return [
    textColumn(ctx, {
      id: 'name',
      header: 'Name',
      visible: true,
      width: 220,
      sortKey: 'name',
      required: true,
    }),
    {
      id: 'status',
      header: 'Status',
      cell: ({ row }) => (
        <EditWrap
          editable={ctx.canManage}
          readOnly={
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${CANDIDATE_STATUS_TAG_COLORS[row.original.status]}`}
            >
              {statusLabel(row.original.status)}
            </span>
          }
        >
          <SelectCell
            value={row.original.status}
            options={STATUS_OPTIONS}
            onSave={(value) =>
              ctx.onFieldUpdate(row.original.id, { status: value as CandidateStatus })
            }
          />
        </EditWrap>
      ),
      meta: meta('Status', true, 150),
    },
    {
      id: 'jobOpening',
      header: 'Job Opening',
      cell: ({ row }) => (
        <EditWrap
          editable={ctx.canManage}
          readOnly={
            row.original.appliedJobOpeningCode
              ? `${row.original.appliedJobOpeningCode} - ${row.original.appliedJobOpeningTitle ?? ''}`
              : '—'
          }
        >
          <SelectCell
            value={row.original.appliedJobOpeningId}
            options={jobOpeningOptions(row.original, ctx.getJobOpenings())}
            allowClear
            onSave={(value) => ctx.onFieldUpdate(row.original.id, { appliedJobOpeningId: value })}
          />
        </EditWrap>
      ),
      meta: meta('Job Opening', true, 240),
    },
    numberColumn(ctx, {
      id: 'experienceYears',
      header: 'Experience',
      visible: true,
      width: 120,
      sortKey: 'experienceYears',
    }),
    textColumn(ctx, {
      id: 'currentPosition',
      header: 'Current Position',
      visible: true,
      width: 180,
    }),
    textColumn(ctx, { id: 'currentCompany', header: 'Current Company', visible: true, width: 180 }),
    textColumn(ctx, { id: 'city', header: 'City', visible: true, width: 140 }),
    textColumn(ctx, { id: 'noticePeriod', header: 'Notice Period', visible: true, width: 140 }),
    textColumn(ctx, { id: 'email', header: 'Email', visible: false, width: 220, type: 'email' }),
    textColumn(ctx, { id: 'phone', header: 'Phone', visible: false, width: 150 }),
    textColumn(ctx, { id: 'institute', header: 'Institute', visible: false, width: 180 }),
    {
      id: 'educationLevel',
      header: 'Education',
      cell: ({ row }) => (
        <EditWrap
          editable={ctx.canManage}
          readOnly={
            row.original.educationLevel ? educationDegreeLabel(row.original.educationLevel) : '—'
          }
        >
          <SelectCell
            value={row.original.educationLevel}
            options={EDUCATION_OPTIONS}
            allowClear
            onSave={(value) =>
              ctx.onFieldUpdate(row.original.id, { educationLevel: value as EducationLevel | null })
            }
          />
        </EditWrap>
      ),
      meta: meta('Education', false, 140),
    },
    numberColumn(ctx, {
      id: 'graduationYear',
      header: 'Graduation Year',
      visible: false,
      width: 140,
    }),
    numberColumn(ctx, {
      id: 'currentSalary',
      header: 'Current Salary',
      visible: false,
      width: 150,
      salary: true,
    }),
    numberColumn(ctx, {
      id: 'expectedSalary',
      header: 'Expected Salary',
      visible: false,
      width: 150,
      salary: true,
    }),
    numberColumn(ctx, {
      id: 'expectedSalaryPartTime',
      header: 'Part-time Salary',
      visible: false,
      width: 160,
      salary: true,
    }),
    longTextColumn(ctx, 'reasonToSwitch', 'Reason to Switch'),
    longTextColumn(ctx, 'hrRemarks', 'HR Remarks'),
    longTextColumn(ctx, 'interviewerRemarks', 'Interviewer Remarks'),
    {
      id: 'loom',
      header: 'Loom',
      cell: ({ row }) => <CandidateLinkCell href={row.original.loomLink} label="Open Loom ↗" />,
      meta: meta('Loom', false, 130),
    },
    {
      id: 'resume',
      header: 'Resume',
      cell: ({ row }) => (
        <CandidateLinkCell
          href={row.original.resumeUrl}
          label={row.original.resumeFileName ?? 'Open resume ↗'}
        />
      ),
      meta: meta('Resume', false, 180),
    },
    {
      id: 'applicationEmailSubject',
      header: 'Application Subject',
      cell: ({ row }) => <ReadOnlyValue>{row.original.applicationEmailSubject}</ReadOnlyValue>,
      meta: meta('Application Subject', false, 220),
    },
    {
      id: 'applicationEmailReceivedAt',
      header: 'Application Received',
      cell: ({ row }) => (
        <ReadOnlyValue>
          {row.original.applicationEmailReceivedAt
            ? formatDate(row.original.applicationEmailReceivedAt)
            : null}
        </ReadOnlyValue>
      ),
      meta: meta('Application Received', false, 170),
    },
    {
      id: 'applicationMessage',
      header: 'Application Message',
      cell: ({ row }) => <ReadOnlyValue>{row.original.applicationMessage}</ReadOnlyValue>,
      meta: meta('Application Message', false, 280),
    },
    {
      id: 'createdBy',
      header: 'Created By',
      cell: ({ row }) => <ReadOnlyValue>{row.original.createdByName}</ReadOnlyValue>,
      meta: meta('Created By', false, 160),
    },
    {
      id: 'createdAt',
      header: 'Created',
      cell: ({ row }) => <ReadOnlyValue>{formatDate(row.original.createdAt)}</ReadOnlyValue>,
      meta: meta('Created', false, 140, 'createdAt'),
    },
    {
      id: 'updatedAt',
      header: 'Updated',
      cell: ({ row }) => <ReadOnlyValue>{formatDate(row.original.updatedAt)}</ReadOnlyValue>,
      meta: meta('Updated', false, 140),
    },
    {
      id: 'actions',
      header: 'Actions',
      cell: ({ row }) => (
        <CandidateActionsCell
          candidate={row.original}
          canManage={ctx.canManage}
          onOpen={ctx.onOpen}
          onEdit={ctx.onEdit}
          onDelete={ctx.onDelete}
        />
      ),
      enableResizing: false,
      meta: meta('Actions', true, 100),
    },
  ]
}
