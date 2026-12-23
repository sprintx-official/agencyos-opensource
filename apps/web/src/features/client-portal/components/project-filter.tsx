import { ProjectSelect } from '@/shared/components/project-select'
import { useEffect, useRef } from 'react'
import { useClientProjects } from '../hooks/use-client-projects'

interface Props {
  value: string | null
  onChange: (v: string | null) => void
}

export function ProjectFilter({ value, onChange }: Props) {
  const { data: projects, isLoading } = useClientProjects()
  const autoPickedRef = useRef(false)

  useEffect(() => {
    if (autoPickedRef.current) return
    if (value !== null) {
      autoPickedRef.current = true
      return
    }
    if (projects && projects.length > 0) {
      autoPickedRef.current = true
      onChange(projects[0].id)
    }
  }, [value, projects, onChange])

  return (
    <ProjectSelect
      projects={projects ?? []}
      value={value ?? ''}
      onChange={(next) => onChange(next || null)}
      emptyLabel="All projects"
      disabled={isLoading}
      className="w-60"
    />
  )
}
