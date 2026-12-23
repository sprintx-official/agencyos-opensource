import { useState } from 'react'
import { ProjectFilter } from '../components/project-filter'
import { TasksWorkspace } from '@/features/tasks/components/tasks-workspace'

export function ClientTasksPage() {
  const [projectId, setProjectId] = useState<string | null>(null)
  return (
    <div className="flex flex-col h-full px-4 py-4 sm:px-6 sm:py-6 md:px-8 md:py-8 gap-6 min-h-0">
      <div className="flex items-center justify-between shrink-0">
        <h1
          className="text-2xl md:text-3xl text-ink"
          style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
        >
          Tasks
        </h1>
        <ProjectFilter value={projectId} onChange={setProjectId} />
      </div>
      <TasksWorkspace projectId={projectId ?? undefined} embedded />
    </div>
  )
}
