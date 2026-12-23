import { useState } from 'react'
import { ProjectFilter } from '../components/project-filter'
import { Files } from '@/features/files'

export function ClientFilesPage() {
  const [projectId, setProjectId] = useState<string | null>(null)
  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="flex justify-end mb-4">
        <ProjectFilter value={projectId} onChange={setProjectId} />
      </div>
      <Files projectId={projectId} />
    </div>
  )
}
