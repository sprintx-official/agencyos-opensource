import { Modal } from '@/shared/components/modal'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { EDUCATION_DEGREE_OPTIONS } from '@agencyos/types'
import { inputClass, CANDIDATE_KANBAN_COLUMNS } from '@/shared/lib/constants'
import { extractErrorMessage } from '@/shared/lib/api'
import {
  useCreateCandidate,
  useJobOpenings,
  useUpdateCandidate,
  useUploadResume,
  type CandidateBody,
} from '../../api'
import type { CandidateDTO, CandidateResumeFillDTO, EducationDegree } from '../../types'
import { SelectMenu } from '@/shared/components/select-menu'
import { CandidateFormField } from './candidate-form-field'
import { CandidateJobOpeningDetails } from './candidate-job-opening-details'
import { CandidateSalaryFields } from './candidate-salary-fields'
import { CandidateResumeFields } from './candidate-resume-fields'
import {
  initialCandidateForm,
  overlayResumeFill,
  resumeFillFields,
  type FormState,
} from './candidate-resume-fill-state'

export type { FormState } from './candidate-resume-fill-state'
const STATUS_OPTIONS = CANDIDATE_KANBAN_COLUMNS.map((c) => ({ value: c.id, label: c.label }))

export type TextFieldRenderer = (
  key: keyof FormState,
  opts?: { type?: string; placeholder?: string; min?: number; max?: number },
) => React.ReactNode

const LOOM_URL_RE = /^https?:\/\/(www\.)?loom\.com\/(share|embed)\/[\w-]+/i
const num = (v: string): number | null => {
  const n = Number(v.trim())
  return v.trim() && !Number.isNaN(n) ? n : null
}
const str = (v: string): string | null => (v.trim() ? v.trim() : null)

const REQUIRED: { key: keyof FormState; label: string }[] = [
  { key: 'name', label: 'Name' },
  { key: 'email', label: 'Email' },
  { key: 'phone', label: 'Phone' },
  { key: 'city', label: 'City' },
  { key: 'institute', label: 'Institute' },
  { key: 'educationLevel', label: 'Education Level' },
  { key: 'currentPosition', label: 'Current Position' },
  { key: 'noticePeriod', label: 'Notice Period' },
  { key: 'reasonToSwitch', label: 'Reason to Switch' },
  { key: 'appliedJobOpeningId', label: 'Job Opening' },
]

interface Props {
  candidate: CandidateDTO | null
  onClose: () => void
  initialFill?: CandidateResumeFillDTO
  highlightedFields?: Set<keyof FormState>
}

export function CandidateFormDrawer({ candidate, onClose, initialFill, highlightedFields }: Props) {
  const isEdit = !!candidate
  const [form, setForm] = useState<FormState>(() =>
    overlayResumeFill(initialCandidateForm(candidate), initialFill ?? {}),
  )
  const [generatedFields, setGeneratedFields] = useState<Set<keyof FormState>>(
    () => highlightedFields ?? resumeFillFields(initialFill ?? {}),
  )
  const [resumeFile, setResumeFile] = useState<File | null>(null)
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({})
  const [savedId, setSavedId] = useState<string | null>(null)

  const { data: openings = [] } = useJobOpenings({ status: 'ACTIVE' })
  const createCandidate = useCreateCandidate()
  const updateCandidate = useUpdateCandidate()
  const uploadResume = useUploadResume()

  const set = (key: keyof FormState, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }))
    setGeneratedFields((prev) => {
      if (!prev.has(key)) return prev
      const next = new Set(prev)
      next.delete(key)
      return next
    })
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: undefined }))
  }

  // Only ACTIVE openings are selectable; keep the candidate's current opening visible in edit mode.
  const openingOptions = useMemo(() => {
    const opts = openings.map((o) => ({
      value: o.id,
      label: `${o.jobCode} - ${o.positionTitle ?? 'Position'}`,
    }))
    if (
      candidate?.appliedJobOpeningId &&
      !opts.some((o) => o.value === candidate.appliedJobOpeningId)
    ) {
      opts.unshift({
        value: candidate.appliedJobOpeningId,
        label: `${candidate.appliedJobOpeningCode ?? ''} - ${candidate.appliedJobOpeningTitle ?? 'Position'} (inactive)`,
      })
    }
    return opts
  }, [openings, candidate])

  const selectedOpening = openings.find((o) => o.id === form.appliedJobOpeningId)

  const saving = createCandidate.isPending || updateCandidate.isPending || uploadResume.isPending

  function validate(): boolean {
    const next: Partial<Record<keyof FormState, string>> = {}
    for (const f of REQUIRED) {
      if (!form[f.key].trim()) next[f.key] = `${f.label} is required`
    }
    if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      next.email = 'Enter a valid email'
    }
    const range = (key: keyof FormState, min: number, max: number, msg: string) => {
      const raw = form[key].trim()
      if (!raw) return
      const n = Number(raw)
      if (Number.isNaN(n) || n < min || n > max) next[key] = msg
    }
    range('graduationYear', 1950, 2100, 'Enter a year between 1950 and 2100')
    range('experienceYears', 0, 80, 'Enter between 0 and 80 years')
    range('currentSalary', 0, Number.MAX_SAFE_INTEGER, 'Cannot be negative')
    range('expectedSalary', 0, Number.MAX_SAFE_INTEGER, 'Cannot be negative')
    range('expectedSalaryPartTime', 0, Number.MAX_SAFE_INTEGER, 'Cannot be negative')
    if (form.loomLink.trim() && !LOOM_URL_RE.test(form.loomLink.trim())) {
      next.loomLink = 'Enter a valid Loom link (loom.com/share/…)'
    }
    setErrors(next)
    return Object.keys(next).length === 0
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!validate()) return

    const body: CandidateBody = {
      name: form.name.trim(),
      email: str(form.email),
      phone: str(form.phone),
      city: str(form.city),
      institute: str(form.institute),
      educationLevel: (form.educationLevel || null) as EducationDegree | null,
      graduationYear: num(form.graduationYear),
      currentPosition: str(form.currentPosition),
      currentCompany: str(form.currentCompany),
      experienceYears: num(form.experienceYears),
      noticePeriod: str(form.noticePeriod),
      reasonToSwitch: str(form.reasonToSwitch),
      currentSalary: num(form.currentSalary),
      expectedSalary: num(form.expectedSalary),
      expectedSalaryPartTime: num(form.expectedSalaryPartTime),
      appliedJobOpeningId: str(form.appliedJobOpeningId),
      loomLink: str(form.loomLink),
      hrRemarks: str(form.hrRemarks),
      interviewerRemarks: str(form.interviewerRemarks),
      status: form.status as CandidateBody['status'],
    }
    let saved: CandidateDTO
    try {
      saved = isEdit
        ? await updateCandidate.mutateAsync({ id: candidate!.id, body })
        : savedId
          ? await updateCandidate.mutateAsync({ id: savedId, body })
          : await createCandidate.mutateAsync(body)
      if (!isEdit) setSavedId(saved.id)
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to save candidate'))
      return
    }

    if (resumeFile) {
      try {
        await uploadResume.mutateAsync({ id: saved.id, file: resumeFile })
      } catch (err) {
        toast.error(
          extractErrorMessage(
            err,
            'Candidate saved, but resume upload failed — retry to attach it',
          ),
        )
        return
      }
    }

    toast.success(isEdit ? 'Candidate updated' : 'Candidate created')
    onClose()
  }

  const text = (
    key: keyof FormState,
    opts: { type?: string; placeholder?: string; min?: number; max?: number } = {},
  ) => (
    <input
      type={opts.type ?? 'text'}
      min={opts.min}
      max={opts.max}
      className={`${inputClass} ${generatedFields.has(key) ? 'ring-1 ring-accent/40 bg-accent/5' : ''} ${errors[key] ? 'border-red-400 focus:ring-red-300' : ''}`}
      value={form[key]}
      onChange={(e) => set(key, e.target.value)}
      placeholder={opts.placeholder}
    />
  )

  return (
    <Modal
      open
      onClose={onClose}
      unstyled
      ariaLabel="Candidate form"
      className="fixed inset-0 flex justify-end bg-ink/20"
    >
      <aside className="fixed inset-y-0 right-0 w-full sm:w-2xl max-w-full z-60 bg-white border-l border-border shadow-xl flex flex-col overflow-hidden animate-slide-in-right pt-[env(safe-area-inset-top,0px)]">
        <form onSubmit={handleSubmit} noValidate className="flex flex-col h-full min-h-0">
          <div className="px-6 py-4 border-b border-border shrink-0 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-ink">
              {isEdit ? 'Edit Candidate' : 'Add New Candidate'}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="text-muted hover:text-ink text-xl leading-none cursor-pointer"
            >
              &times;
            </button>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <CandidateFormField label="Name" required error={errors.name}>
                {text('name', { placeholder: 'John Doe' })}
              </CandidateFormField>
              <CandidateFormField label="Email" required error={errors.email}>
                {text('email', { type: 'email', placeholder: 'john@example.com' })}
              </CandidateFormField>
              <CandidateFormField label="Phone" required error={errors.phone}>
                {text('phone', { placeholder: '03001234567' })}
              </CandidateFormField>
              <CandidateFormField label="City" required error={errors.city}>
                {text('city', { placeholder: 'Lahore' })}
              </CandidateFormField>
              <CandidateFormField label="Institute" required error={errors.institute}>
                {text('institute', { placeholder: 'LUMS' })}
              </CandidateFormField>
              <CandidateFormField label="Degree" required error={errors.educationLevel}>
                <SelectMenu
                  value={form.educationLevel}
                  options={EDUCATION_DEGREE_OPTIONS}
                  onChange={(v) => set('educationLevel', v)}
                  ariaLabel="Degree"
                  placeholder="Select degree"
                  searchable
                  searchPlaceholder="Search degrees…"
                  className={`w-full ${generatedFields.has('educationLevel') ? 'ring-1 ring-accent/40 rounded-lg' : ''}`}
                />
              </CandidateFormField>
              <CandidateFormField label="Graduation Year" error={errors.graduationYear}>
                {text('graduationYear', { type: 'number', min: 1950, max: 2100 })}
              </CandidateFormField>
              <CandidateFormField label="Current Position" required error={errors.currentPosition}>
                {text('currentPosition', { placeholder: 'Software Engineer' })}
              </CandidateFormField>
              <CandidateFormField label="Current Company">
                {text('currentCompany', { placeholder: 'TechCorp' })}
              </CandidateFormField>
              <CandidateFormField label="Experience (Years)" error={errors.experienceYears}>
                {text('experienceYears', { type: 'number', min: 0, max: 80 })}
              </CandidateFormField>
              <CandidateFormField label="Notice Period" required error={errors.noticePeriod}>
                {text('noticePeriod', { placeholder: '1 month' })}
              </CandidateFormField>
              <CandidateFormField label="Job Opening" required error={errors.appliedJobOpeningId}>
                <SelectMenu
                  value={form.appliedJobOpeningId}
                  options={openingOptions}
                  onChange={(v) => set('appliedJobOpeningId', v)}
                  ariaLabel="Job Opening"
                  placeholder="Select a job opening"
                  className="w-full"
                />
              </CandidateFormField>
            </div>

            {selectedOpening && <CandidateJobOpeningDetails opening={selectedOpening} />}

            <CandidateSalaryFields
              status={form.status}
              errors={errors}
              statusOptions={STATUS_OPTIONS}
              onStatusChange={(v) => set('status', v)}
              text={text}
            />

            <CandidateFormField label="Reason to Switch" required error={errors.reasonToSwitch}>
              <textarea
                className={`${inputClass} min-h-20 resize-y ${errors.reasonToSwitch ? 'border-red-400 focus:ring-red-300' : ''}`}
                value={form.reasonToSwitch}
                onChange={(e) => set('reasonToSwitch', e.target.value)}
                placeholder="Why are you looking for a change?"
              />
            </CandidateFormField>

            <CandidateResumeFields
              loomLinkError={errors.loomLink}
              text={text}
              isEdit={isEdit}
              resumeFileName={candidate?.resumeFileName}
              resumeFile={resumeFile}
              onResumeFileChange={setResumeFile}
            />

            <CandidateFormField label="HR Remarks (Optional)">
              <textarea
                className={`${inputClass} min-h-20 resize-y`}
                value={form.hrRemarks}
                onChange={(e) => set('hrRemarks', e.target.value)}
                placeholder="HR notes…"
              />
            </CandidateFormField>
            <CandidateFormField label="Interviewer Remarks (Optional)">
              <textarea
                className={`${inputClass} min-h-20 resize-y`}
                value={form.interviewerRemarks}
                onChange={(e) => set('interviewerRemarks', e.target.value)}
                placeholder="Interviewer notes…"
              />
            </CandidateFormField>
          </div>

          <div className="px-6 py-4 border-t border-border bg-surface flex items-center justify-end gap-3 shrink-0 pb-[calc(1rem+env(safe-area-inset-bottom,0px))]">
            <button
              type="button"
              onClick={onClose}
              className="border border-border text-ink hover:bg-warm rounded-lg px-3 py-2 text-sm cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="bg-accent text-white hover:bg-accent/90 rounded-lg px-4 py-2 text-sm font-medium disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Saving…' : isEdit ? 'Update Candidate' : 'Add Candidate'}
            </button>
          </div>
        </form>
      </aside>
    </Modal>
  )
}
