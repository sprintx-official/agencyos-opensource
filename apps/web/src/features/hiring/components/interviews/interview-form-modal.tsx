import { Modal } from '@/shared/components/modal'
import { DateInput } from '@/shared/components/date-time-picker/date-input'
import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { extractErrorMessage } from '@/shared/lib/api'
import { inputClass, labelClass } from '@/shared/lib/constants'
import {
  useCandidateAssignments,
  useCandidates,
  useRescheduleInterview,
  useScheduleInterview,
  useUpdateInterview,
} from '../../api'
import type { InterviewDTO, InterviewStatus, QuestionInterviewType } from '../../types'
import { SelectMenu } from '@/shared/components/select-menu'
import { INTERVIEW_STATUS_OPTIONS, INTERVIEW_TYPE_OPTIONS, STAGE_TO_KEY } from './interview-utils'

interface Props {
  mode: 'create' | 'edit' | 'reschedule'
  interview?: InterviewDTO | null
  presetCandidateId?: string
  isManager?: boolean
  onClose: () => void
}

const Req = () => <span className="text-muted">*</span>
const todayISO = () => new Date().toISOString().slice(0, 10)

type Errors = Partial<Record<'candidate' | 'interviewer' | 'date' | 'time', string>>

export function InterviewFormModal({ mode, interview, presetCandidateId, onClose }: Props) {
  const schedule = useScheduleInterview()
  const update = useUpdateInterview()
  const reschedule = useRescheduleInterview()
  const isEdit = mode === 'edit'
  const isReschedule = mode === 'reschedule'
  const isCreate = mode === 'create'

  const [candidateId, setCandidateId] = useState(interview?.candidateId ?? presetCandidateId ?? '')
  const [type, setType] = useState<QuestionInterviewType>(interview?.type ?? 'TECHNICAL_INTERVIEW')
  const [interviewerId, setInterviewerId] = useState(interview?.interviewerId ?? '')
  const [date, setDate] = useState(interview?.scheduledDate ?? '')
  const [time, setTime] = useState(interview?.scheduledTime ?? '')
  const [duration, setDuration] = useState(String(interview?.durationMinutes ?? 30))
  const [location, setLocation] = useState(interview?.location ?? '')
  const [meetingLink, setMeetingLink] = useState(interview?.meetingLink ?? '')
  const [notes, setNotes] = useState(interview?.notes ?? '')
  const [feedback, setFeedback] = useState(interview?.feedback ?? '')
  const [rating, setRating] = useState(interview?.rating != null ? String(interview.rating) : '')
  const [status, setStatus] = useState<InterviewStatus>(interview?.status ?? 'SCHEDULED')
  const [reason, setReason] = useState('')
  const [errors, setErrors] = useState<Errors>({})

  const { data: candidates } = useCandidates()
  const { data: assignments } = useCandidateAssignments(candidateId || undefined)

  const candidateOptions = useMemo(
    () => (candidates ?? []).map((c) => ({ value: c.id, label: c.name })),
    [candidates],
  )
  const interviewerOptions = useMemo(() => {
    if (!assignments) return []
    return assignments[STAGE_TO_KEY[type]].map((u) => ({
      value: u.id,
      label: u.role ? `${u.name} (${u.role})` : u.name,
    }))
  }, [assignments, type])
  const noInterviewers = !!candidateId && interviewerOptions.length === 0

  useEffect(() => {
    if (isCreate && interviewerId && !interviewerOptions.some((o) => o.value === interviewerId)) {
      setInterviewerId('')
    }
  }, [interviewerOptions, interviewerId, isCreate])

  const pending = schedule.isPending || update.isPending || reschedule.isPending
  const title = isReschedule
    ? 'Reschedule Interview'
    : isEdit
      ? 'Update Interview'
      : 'Schedule Interview'

  async function submit() {
    try {
      if (isReschedule && interview) {
        if (!date || !time) {
          toast.error('Date and time are required')
          return
        }
        await reschedule.mutateAsync({
          id: interview.id,
          body: {
            scheduledDate: date,
            scheduledTime: time,
            durationMinutes: Number(duration) || 30,
            reason: reason.trim() || null,
          },
        })
        toast.success('Interview rescheduled')
      } else if (isEdit && interview) {
        await update.mutateAsync({
          id: interview.id,
          body: {
            type,
            scheduledDate: date,
            scheduledTime: time,
            durationMinutes: Number(duration) || 30,
            location: location.trim() || null,
            meetingLink: meetingLink.trim() || null,
            notes: notes.trim() || null,
            feedback: feedback.trim() || null,
            rating: rating ? Number(rating) : null,
            status,
          },
        })
        toast.success('Interview updated')
      } else {
        const next: Errors = {}
        if (!candidateId) next.candidate = 'Candidate is required'
        if (!interviewerId) next.interviewer = 'Interviewer is required'
        if (!date) next.date = 'Date is required'
        if (!time) next.time = 'Time is required'
        setErrors(next)
        if (Object.keys(next).length) return
        await schedule.mutateAsync({
          candidateId,
          interviewerId,
          type,
          scheduledDate: date,
          scheduledTime: time,
          durationMinutes: Number(duration) || 30,
          location: location.trim() || null,
          meetingLink: meetingLink.trim() || null,
          notes: notes.trim() || null,
        })
        toast.success('Interview scheduled')
      }
      onClose()
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to save interview'))
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      unstyled
      ariaLabel="Interview form"
      className="fixed inset-0 flex justify-end bg-ink/20"
    >
      <aside className="fixed inset-y-0 right-0 w-full sm:w-3xl max-w-full z-60 bg-white border-l border-border shadow-xl flex flex-col overflow-hidden animate-slide-in-right">
        <header className="shrink-0 flex items-center justify-between border-b border-border px-6 py-4">
          <h2 className="text-lg font-semibold text-ink">{title}</h2>
          <button
            onClick={onClose}
            className="text-muted hover:text-ink cursor-pointer"
            aria-label="Close"
          >
            ✕
          </button>
        </header>

        <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-4">
            {isCreate && (
              <>
                <div>
                  <label className={labelClass}>
                    Candidate <Req />
                  </label>
                  <SelectMenu
                    value={candidateId}
                    options={candidateOptions}
                    onChange={setCandidateId}
                    invalid={!!errors.candidate}
                    placeholder="Select a candidate"
                    className="w-full"
                  />
                  {errors.candidate && (
                    <p className="text-xs text-red-600 mt-1">{errors.candidate}</p>
                  )}
                </div>
                <div>
                  <label className={labelClass}>
                    Interviewer <Req />
                  </label>
                  <SelectMenu
                    value={interviewerId}
                    options={interviewerOptions}
                    onChange={setInterviewerId}
                    disabled={!candidateId}
                    invalid={!!errors.interviewer}
                    placeholder={candidateId ? 'Select an interviewer' : 'Select candidate first'}
                    className="w-full"
                  />
                  {noInterviewers ? (
                    <p className="text-xs text-amber-600 mt-1 font-medium">
                      No interviewers assigned for{' '}
                      {INTERVIEW_TYPE_OPTIONS.find((o) => o.value === type)?.label}.
                      <span className="block font-normal text-amber-600/90">
                        Assign interviewers to this stage using “Assign Interviewers” on the
                        candidate.
                      </span>
                    </p>
                  ) : (
                    errors.interviewer && (
                      <p className="text-xs text-red-600 mt-1">{errors.interviewer}</p>
                    )
                  )}
                </div>
              </>
            )}

            <div>
              <label className={labelClass}>Date {isCreate && <Req />}</label>
              <DateInput
                type="date"
                min={todayISO()}
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className={`${inputClass} ${errors.date ? 'border-red-400 focus:ring-red-300' : ''}`}
              />
              {errors.date && <p className="text-xs text-red-600 mt-1">{errors.date}</p>}
            </div>
            <div>
              <label className={labelClass}>Time {isCreate && <Req />} (HH:MM)</label>
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className={`${inputClass} ${errors.time ? 'border-red-400 focus:ring-red-300' : ''}`}
              />
              {errors.time && <p className="text-xs text-red-600 mt-1">{errors.time}</p>}
            </div>

            <div>
              <label className={labelClass}>Duration (minutes)</label>
              <input
                type="number"
                min={15}
                max={240}
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                className={inputClass}
              />
            </div>
            {!isReschedule && (
              <div>
                <label className={labelClass}>Type {isCreate && <Req />}</label>
                <SelectMenu
                  value={type}
                  options={INTERVIEW_TYPE_OPTIONS}
                  onChange={setType}
                  className="w-full"
                />
              </div>
            )}

            {isReschedule && (
              <div className="sm:col-span-2">
                <label className={labelClass}>Reschedule Reason (Optional)</label>
                <textarea
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  maxLength={500}
                  rows={3}
                  placeholder="Please provide a reason for rescheduling…"
                  className={inputClass}
                />
                <p className="text-xs text-muted mt-1">{reason.length}/500 characters</p>
              </div>
            )}

            {!isReschedule && (
              <>
                <div>
                  <label className={labelClass}>Location</label>
                  <input
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="e.g., Zoom, Office Room 101"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Meeting Link</label>
                  <input
                    value={meetingLink}
                    onChange={(e) => setMeetingLink(e.target.value)}
                    placeholder="https://…"
                    className={inputClass}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className={labelClass}>Notes</label>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    rows={3}
                    placeholder="Pre-interview notes…"
                    className={inputClass}
                  />
                </div>
              </>
            )}

            {isEdit && (
              <>
                <div className="sm:col-span-2">
                  <label className={labelClass}>Feedback</label>
                  <textarea
                    value={feedback}
                    onChange={(e) => setFeedback(e.target.value)}
                    rows={4}
                    placeholder="Post-interview feedback…"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Rating (1–5)</label>
                  <input
                    type="number"
                    min={1}
                    max={5}
                    value={rating}
                    onChange={(e) => setRating(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Status</label>
                  <SelectMenu
                    value={status}
                    options={INTERVIEW_STATUS_OPTIONS}
                    onChange={setStatus}
                    className="w-full"
                  />
                </div>
              </>
            )}
          </div>
        </div>

        <footer className="shrink-0 flex items-center justify-end gap-2 border-t border-border px-6 py-4">
          <button
            onClick={onClose}
            className="rounded-lg border border-border px-4 h-9 text-sm font-medium text-ink hover:bg-warm cursor-pointer"
          >
            Cancel
          </button>
          <button
            onClick={submit}
            disabled={pending || (isCreate && noInterviewers)}
            className="rounded-lg bg-accent text-white px-4 h-9 text-sm font-medium hover:bg-accent/90 disabled:opacity-50 cursor-pointer"
          >
            {pending
              ? 'Saving…'
              : isReschedule
                ? 'Reschedule Interview'
                : isEdit
                  ? 'Update Interview'
                  : 'Schedule Interview'}
          </button>
        </footer>
      </aside>
    </Modal>
  )
}
