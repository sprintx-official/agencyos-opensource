import type { EducationDegree } from './education-degrees'

export const CANDIDATE_STATUSES = [
  'NEW_APPLICANTS',
  'SCREENED',
  'CALL_INTERVIEW',
  'TECHNICAL_INTERVIEW',
  'FINAL_INTERVIEW',
  'HIRED',
  'REJECTED',
] as const
export type CandidateStatus = (typeof CANDIDATE_STATUSES)[number]

export const RESUME_EXTRACTION_STATUSES = [
  'NOT_STARTED',
  'PENDING',
  'PROCESSING',
  'EXTRACTED',
  'FAILED',
] as const
export type ResumeExtractionStatus = (typeof RESUME_EXTRACTION_STATUSES)[number]
export { EDUCATION_DEGREES as EDUCATION_LEVELS } from './education-degrees'
export type { EducationDegree as EducationLevel } from './education-degrees'
type EducationLevel = EducationDegree

export const JOB_OPENING_STATUSES = ['ACTIVE', 'INACTIVE', 'CLOSED'] as const
export type JobOpeningStatus = (typeof JOB_OPENING_STATUSES)[number]

export const POSITION_STATUSES = ['ACTIVE', 'INACTIVE'] as const
export type PositionStatus = (typeof POSITION_STATUSES)[number]

export const POSITION_SORTS = [
  'newest',
  'oldest',
  'name_asc',
  'name_desc',
  'status_active',
  'status_inactive',
] as const
export type PositionSort = (typeof POSITION_SORTS)[number]

export const QUESTION_CATEGORIES = [
  'TECHNICAL',
  'BEHAVIORAL',
  'GENERAL',
  'PROBLEM_SOLVING',
] as const
export type QuestionCategory = (typeof QUESTION_CATEGORIES)[number]

export const QUESTION_INTERVIEW_TYPES = [
  'CALL_INTERVIEW',
  'TECHNICAL_INTERVIEW',
  'FINAL_INTERVIEW',
] as const
export type QuestionInterviewType = (typeof QUESTION_INTERVIEW_TYPES)[number]

export interface PositionDTO {
  id: string
  title: string
  description: string | null
  department: string | null
  location: string | null
  status: PositionStatus
  openingsCount: number
  createdById: string
  createdByName: string | null
  createdAt: string
  updatedAt: string
}

export interface JobOpeningDTO {
  id: string
  jobCode: string
  positionId: string
  positionTitle: string | null
  department: string | null
  location: string | null
  quantity: number
  deadline: string | null
  description: string | null
  requirements: string | null
  salaryRange: string | null
  status: JobOpeningStatus
  candidatesCount: number
  createdById: string
  createdByName: string | null
  createdAt: string
  updatedAt: string
}

export interface CandidateDTO {
  id: string
  name: string
  email: string | null
  phone: string | null
  city: string | null
  institute: string | null
  educationLevel: EducationLevel | null
  graduationYear: number | null
  currentPosition: string | null
  currentCompany: string | null
  experienceYears: number | null
  noticePeriod: string | null
  reasonToSwitch: string | null
  currentSalary: number | null
  expectedSalary: number | null
  expectedSalaryPartTime: number | null
  appliedJobOpeningId: string | null
  appliedJobOpeningCode: string | null
  appliedJobOpeningTitle: string | null
  resumeFileName: string | null
  resumeUrl: string | null
  resumeExtraction: CandidateResumeExtractionDTO
  applicationMessage: string | null
  applicationEmailSubject: string | null
  applicationEmailReceivedAt: string | null
  loomLink: string | null
  hrRemarks: string | null
  interviewerRemarks: string | null
  status: CandidateStatus
  createdById: string
  createdByName: string | null
  createdAt: string
  updatedAt: string
}

export type CandidateDetailDTO = CandidateDTO

export interface CandidateResumeExtractionDTO {
  status: ResumeExtractionStatus
  errorMessage: string | null
  extractedAt: string | null
}

export type CandidateResumeFillDTO = Partial<
  Pick<
    CandidateDTO,
    | 'name'
    | 'email'
    | 'phone'
    | 'city'
    | 'institute'
    | 'educationLevel'
    | 'graduationYear'
    | 'currentPosition'
    | 'currentCompany'
    | 'experienceYears'
  >
>

export const RESUME_FILL_JOB_STATUSES = ['PENDING', 'PROCESSING', 'COMPLETED', 'FAILED'] as const
export type ResumeFillJobStatus = (typeof RESUME_FILL_JOB_STATUSES)[number]

export interface CandidateResumeFillJobDTO {
  jobId: string
  status: ResumeFillJobStatus
  fill?: CandidateResumeFillDTO
  errorMessage?: string
}

export interface CareersEmailAttachmentDTO {
  id: string
  fileName: string
  mimeType: string
  size: number
}

export interface CareersEmailCandidateDTO {
  messageId: string
  proposedName: string
  senderEmail: string
  subject: string
  receivedAt: string
  attachments: CareersEmailAttachmentDTO[]
  defaultAttachmentId: string
}

export interface CareersEmailIntegrationDTO {
  configured: boolean
  mailbox: string | null
}

export interface BulkCareersEmailImportItem {
  messageId: string
  attachmentId: string
  name: string
}

export type BulkCareersEmailImportResult =
  | { messageId: string; status: 'CREATED'; candidateId: string }
  | { messageId: string; status: 'FAILED'; code: string; message: string }

export interface BulkCareersEmailImportDTO {
  results: BulkCareersEmailImportResult[]
}

export interface BulkCareersEmailDismissDTO {
  dismissedMessageIds: string[]
}

export interface QuestionDTO {
  id: string
  questionText: string
  idealAnswer: string | null
  category: QuestionCategory
  interviewType: QuestionInterviewType
  tags: string[]
  isActive: boolean
  createdById: string
  createdByName: string | null
  createdAt: string
  updatedAt: string
}

export type InterviewStatus = 'SCHEDULED' | 'COMPLETED' | 'CANCELLED' | 'RESCHEDULED'

export type InterviewResponseRating = 'CORRECT' | 'PARTIAL_CORRECT' | 'WRONG'

export interface InterviewDTO {
  id: string
  candidateId: string
  candidateName: string
  candidateEmail: string | null
  candidatePhone: string | null
  interviewerId: string
  interviewerName: string | null
  interviewerEmail: string | null
  type: QuestionInterviewType
  responseCount: number
  scheduledAt: string
  scheduledDate: string
  scheduledTime: string
  durationMinutes: number
  location: string | null
  meetingLink: string | null
  status: InterviewStatus
  notes: string | null
  feedback: string | null
  rating: number | null
  createdById: string
  createdByName: string | null
  createdAt: string
  updatedAt: string
}

export interface AssignedUserDTO {
  id: string
  name: string
  email: string
  role: string
}

export interface StageAssignmentDTO {
  callInterview: AssignedUserDTO[]
  technicalInterview: AssignedUserDTO[]
  finalInterview: AssignedUserDTO[]
}

export interface InterviewResponseDTO {
  id: string
  interviewId: string
  questionId: string
  questionText: string
  idealAnswer: string | null
  answer: string | null
  rating: InterviewResponseRating
  interviewerNotes: string | null
  category: QuestionCategory
  tags: string[]
}

export interface InterviewReportDTO {
  interview: InterviewDTO
  totalQuestions: number
  correctCount: number
  partialCount: number
  wrongCount: number
  totalPoints: number
  scorePercentage: number
  responses: InterviewResponseDTO[]
}

export interface QuestionHistoryDTO {
  candidateId: string
  totalInterviews: number
  totalQuestionsAsked: number
  interviewReports: InterviewReportDTO[]
}
