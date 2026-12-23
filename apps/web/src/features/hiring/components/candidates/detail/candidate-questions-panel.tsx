import { useMemo, useState } from 'react'
import { useAuthStore } from '@/shared/lib/auth'
import { useInterviews } from '../../../api'
import type { InterviewDTO, QuestionInterviewType } from '../../../types'
import { CandidateQuestionsStage } from './candidate-questions-stage'
import { QuestionHistoryWidget } from './question-history-widget'

interface Props {
  show: boolean
  candidateId: string
}

const TABS = [
  { id: 'CALL_INTERVIEW', label: 'Call' },
  { id: 'TECHNICAL_INTERVIEW', label: 'Technical' },
  { id: 'FINAL_INTERVIEW', label: 'Final' },
  { id: 'HISTORY', label: 'History' },
] as const
type TabId = (typeof TABS)[number]['id']

const STAGE_LABEL: Record<QuestionInterviewType, string> = {
  CALL_INTERVIEW: 'call interview',
  TECHNICAL_INTERVIEW: 'technical interview',
  FINAL_INTERVIEW: 'final interview',
}

function latestOfType(
  interviews: InterviewDTO[],
  type: QuestionInterviewType,
): InterviewDTO | undefined {
  return interviews
    .filter((i) => i.type === type && i.status !== 'CANCELLED')
    .sort((a, b) => b.scheduledAt.localeCompare(a.scheduledAt))[0]
}

export function CandidateQuestionsPanel({ show, candidateId }: Props) {
  const [tab, setTab] = useState<TabId>('CALL_INTERVIEW')
  const role = useAuthStore((s) => s.user?.role)
  const userId = useAuthStore((s) => s.user?.id)
  const isManager = role === 'OWNER' || role === 'HR'

  const { data } = useInterviews({ candidateId })
  // Interviewers only see rounds of interviews they conduct, so a newer interview by someone else cannot hide theirs.
  const interviews = useMemo(() => {
    const all = data ?? []
    return isManager ? all : all.filter((i) => i.interviewerId === userId)
  }, [data, isManager, userId])

  if (!show) return null

  return (
    <div className="flex flex-col h-full min-h-0 overflow-hidden bg-white">
      <div className="shrink-0 flex border-b border-border">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`flex-1 h-9 flex items-center justify-center text-sm font-medium truncate transition-colors cursor-pointer ${
              tab === t.id ? 'bg-accent text-white' : 'text-muted hover:text-ink hover:bg-warm'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto p-4">
        {tab === 'HISTORY' ? (
          <QuestionHistoryWidget candidateId={candidateId} enabled={tab === 'HISTORY'} />
        ) : (
          <StageTab
            type={tab}
            interview={latestOfType(interviews, tab)}
            canView={isManager}
            userId={userId}
          />
        )}
      </div>
    </div>
  )
}

function StageTab({
  type,
  interview,
  canView,
  userId,
}: {
  type: QuestionInterviewType
  interview: InterviewDTO | undefined
  canView: boolean
  userId: string | undefined
}) {
  if (!interview) {
    return (
      <p className="py-10 text-center text-sm text-muted">No {STAGE_LABEL[type]} scheduled yet.</p>
    )
  }
  if (!canView && interview.interviewerId !== userId) {
    return (
      <p className="py-10 text-center text-sm text-muted">
        You are not assigned to this interview.
      </p>
    )
  }
  return <CandidateQuestionsStage interview={interview} />
}
