import type {
  InterviewResponseRating,
  InterviewStatus,
  QuestionCategory,
  QuestionInterviewType,
} from '../../types'

export const INTERVIEW_TYPE_LABEL: Record<QuestionInterviewType, string> = {
  CALL_INTERVIEW: 'Call Interview',
  TECHNICAL_INTERVIEW: 'Technical Interview',
  FINAL_INTERVIEW: 'Final Interview',
}

export const INTERVIEW_STATUS_LABEL: Record<InterviewStatus, string> = {
  SCHEDULED: 'Scheduled',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
  RESCHEDULED: 'Rescheduled',
}

export const INTERVIEW_STATUS_TAG: Record<InterviewStatus, string> = {
  SCHEDULED: 'bg-tag-blue text-tag-blue-text',
  COMPLETED: 'bg-tag-green text-tag-green-text',
  CANCELLED: 'bg-tag-red text-tag-red-text',
  RESCHEDULED: 'bg-tag-amber text-tag-amber-text',
}

export const INTERVIEW_TYPE_OPTIONS: { value: QuestionInterviewType; label: string }[] = [
  { value: 'CALL_INTERVIEW', label: 'Call Interview' },
  { value: 'TECHNICAL_INTERVIEW', label: 'Technical Interview' },
  { value: 'FINAL_INTERVIEW', label: 'Final Interview' },
]

export const INTERVIEW_STATUS_OPTIONS: { value: InterviewStatus; label: string }[] = [
  { value: 'SCHEDULED', label: 'Scheduled' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'CANCELLED', label: 'Cancelled' },
  { value: 'RESCHEDULED', label: 'Rescheduled' },
]

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

// Interviews are stored in the entered time (UTC), so format from the ISO parts, not the viewer zone.
export function formatScheduled(iso: string): string {
  const d = new Date(iso)
  const date = `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`
  return `${date} at ${iso.slice(11, 16)}`
}

export const INTERVIEW_RESPONSE_RATING_LABEL: Record<InterviewResponseRating, string> = {
  CORRECT: 'Correct',
  PARTIAL_CORRECT: 'Partial',
  WRONG: 'Wrong',
}

export const INTERVIEW_RESPONSE_RATING_TAG_COLORS: Record<InterviewResponseRating, string> = {
  CORRECT: 'bg-tag-green text-tag-green-text',
  PARTIAL_CORRECT: 'bg-tag-amber text-tag-amber-text',
  WRONG: 'bg-tag-red text-tag-red-text',
}

export const INTERVIEW_RESPONSE_RATING_OPTIONS: {
  value: InterviewResponseRating
  label: string
}[] = [
  { value: 'CORRECT', label: 'Correct' },
  { value: 'PARTIAL_CORRECT', label: 'Partial' },
  { value: 'WRONG', label: 'Wrong' },
]

export const GENERATE_CATEGORY_OPTIONS: { value: 'All' | QuestionCategory; label: string }[] = [
  { value: 'All', label: 'All Categories' },
  { value: 'TECHNICAL', label: 'Technical' },
  { value: 'BEHAVIORAL', label: 'Behavioral' },
  { value: 'GENERAL', label: 'General' },
  { value: 'PROBLEM_SOLVING', label: 'Problem Solving' },
]

export function scoreBadgeClass(pct: number): string {
  if (pct >= 75) return 'bg-tag-green text-tag-green-text'
  if (pct >= 50) return 'bg-tag-amber text-tag-amber-text'
  return 'bg-tag-red text-tag-red-text'
}

export function scoreBarClass(pct: number): string {
  if (pct >= 75) return 'bg-tag-green-text'
  if (pct >= 50) return 'bg-tag-amber-text'
  return 'bg-tag-red-text'
}

export function scoreText(pct: number): string {
  return `${pct.toFixed(1)}%`
}

export const STAGE_TO_KEY: Record<
  QuestionInterviewType,
  'callInterview' | 'technicalInterview' | 'finalInterview'
> = {
  CALL_INTERVIEW: 'callInterview',
  TECHNICAL_INTERVIEW: 'technicalInterview',
  FINAL_INTERVIEW: 'finalInterview',
}
