import { lazy, Suspense, useState } from 'react'
import type { CandidateDTO } from '../../../types'

const ResumeViewer = lazy(() =>
  import('./resume-viewer').then((m) => ({ default: m.ResumeViewer })),
)
const LoomViewer = lazy(() => import('./loom-viewer').then((m) => ({ default: m.LoomViewer })))

interface Props {
  candidate: CandidateDTO
}

const SUB_TABS = [
  { id: 'resume', label: 'Resume' },
  { id: 'loom', label: 'Loom Video' },
] as const
type SubTab = (typeof SUB_TABS)[number]['id']

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-1 items-center justify-center text-sm text-muted">{children}</div>
  )
}

export function CandidateResumeLoomCenter({ candidate }: Props) {
  const [sub, setSub] = useState<SubTab>('resume')

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-white">
      <div className="flex shrink-0 border-b border-border">
        {SUB_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSub(t.id)}
            className={`relative -mb-px flex-1 h-10 flex items-center justify-center border-b-2 text-sm font-medium transition-colors cursor-pointer ${
              sub === t.id
                ? 'border-accent text-accent'
                : 'border-transparent text-muted hover:text-ink'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="flex min-h-0 flex-1 flex-col">
        <Suspense fallback={<Centered>Loading…</Centered>}>
          {sub === 'resume' ? (
            candidate.resumeUrl ? (
              <ResumeViewer candidate={candidate} />
            ) : (
              <Centered>No resume uploaded</Centered>
            )
          ) : candidate.loomLink ? (
            <LoomViewer loomLink={candidate.loomLink} />
          ) : (
            <Centered>No Video Available</Centered>
          )}
        </Suspense>
      </div>
    </div>
  )
}
