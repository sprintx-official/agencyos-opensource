import { useSearchParams } from 'react-router'
import { useAuthStore } from '@/shared/lib/auth'
import { CandidatesPanel } from './candidates/candidates-panel'
import { InterviewsPanel } from './interviews/interviews-panel'
import { JobOpeningsPanel } from './job-openings/job-openings-panel'
import { PositionsPanel } from './positions/positions-panel'
import { QuestionsPanel } from './questions/questions-panel'

const SERIF = { fontFamily: "'Instrument Serif', Georgia, serif" }

const ALL_TABS = [
  { id: 'candidates', label: 'Candidates' },
  { id: 'interviews', label: 'Interviews' },
  { id: 'job-openings', label: 'Job Openings' },
  { id: 'positions', label: 'Positions' },
  { id: 'questions', label: 'Questions' },
] as const

type TabId = (typeof ALL_TABS)[number]['id']

const ASSIGNEE_TABS: TabId[] = ['candidates', 'interviews']

export function HiringPage() {
  const role = useAuthStore((s) => s.user?.role)
  const isManager = role === 'OWNER' || role === 'HR'
  const tabs = isManager ? ALL_TABS : ALL_TABS.filter((t) => ASSIGNEE_TABS.includes(t.id))

  const [searchParams, setSearchParams] = useSearchParams()
  const raw = searchParams.get('tab')
  const active: TabId = tabs.some((t) => t.id === raw) ? (raw as TabId) : 'candidates'

  const setActive = (id: TabId) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      next.set('tab', id)
      return next
    })
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl md:text-3xl text-ink" style={SERIF}>
          Hiring
        </h1>
        <p className="text-sm text-muted mt-0.5">
          {isManager
            ? 'Manage candidates, interviews, job openings, positions, and questions.'
            : 'View your assigned candidates and interviews.'}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-1 border-b border-border">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setActive(t.id)}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              active === t.id
                ? 'border-ink text-ink'
                : 'border-transparent text-muted hover:text-ink hover:border-border'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {active === 'candidates' && <CandidatesPanel />}
      {active === 'interviews' && <InterviewsPanel />}
      {active === 'job-openings' && isManager && <JobOpeningsPanel />}
      {active === 'positions' && isManager && <PositionsPanel />}
      {active === 'questions' && isManager && <QuestionsPanel />}
    </div>
  )
}
