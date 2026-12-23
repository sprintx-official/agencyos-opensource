import { useEffect, useRef, useState } from 'react'
import { TasksWorkspace } from '@/features/tasks/components/tasks-workspace'

interface ProjectTasksTabProps {
  projectId: string
}

export function ProjectTasksTab({ projectId }: ProjectTasksTabProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [height, setHeight] = useState(400)

  useEffect(() => {
    const measure = () => {
      if (!containerRef.current) return
      const top = containerRef.current.getBoundingClientRect().top
      const bottomPad = window.innerWidth >= 768 ? 36 : 96
      setHeight(Math.max(300, window.innerHeight - top - bottomPad))
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [])

  return (
    <div ref={containerRef} className="flex min-h-0 flex-col overflow-hidden" style={{ height }}>
      <TasksWorkspace projectId={projectId} embedded />
    </div>
  )
}
