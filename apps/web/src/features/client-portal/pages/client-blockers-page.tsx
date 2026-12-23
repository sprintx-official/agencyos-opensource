import { useState } from 'react'
import { ProjectFilter } from '../components/project-filter'
import { BlockersWorkspace } from '@/features/blockers/components/blockers-workspace'

export function ClientBlockersPage() {
  const [projectId, setProjectId] = useState<string | null>(null)
  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="flex items-center justify-between mb-4">
        <h1
          className="text-xl text-ink"
          style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
        >
          Blockers
        </h1>
        <ProjectFilter value={projectId} onChange={setProjectId} />
      </div>
      <BlockersWorkspace projectId={projectId ?? undefined} embedded />
    </div>
  )
}
