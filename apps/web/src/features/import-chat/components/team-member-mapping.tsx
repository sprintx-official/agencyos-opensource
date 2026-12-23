import { useEffect, useRef } from 'react'
import { labelClass } from '@/shared/lib/constants'
import { SearchSelect } from '@/shared/components/search-select'
import { importUserLabel } from '../import-user-options'
import { findBestTeamMember } from '../fuzzy-match'
import type { ImportState, ImportAction, TeamMemberOption } from '../types'

interface TeamMemberMappingProps {
  teamParticipants: string[]
  teamMembers: TeamMemberOption[]
  teamMemberMappings: ImportState['teamMemberMappings']
  dispatch: React.Dispatch<ImportAction>
}

export function TeamMemberMapping({
  teamParticipants,
  teamMembers,
  teamMemberMappings,
  dispatch,
}: TeamMemberMappingProps) {
  const autoSelected = useRef(new Set<string>())

  useEffect(() => {
    if (teamMembers.length === 0) return
    for (const p of teamParticipants) {
      if (autoSelected.current.has(p)) continue
      autoSelected.current.add(p)
      if (teamMemberMappings[p]) continue
      const match = findBestTeamMember(p, teamMembers)
      if (match) dispatch({ type: 'SET_TEAM_MEMBER_MAPPING', senderName: p, userId: match.id })
    }
  }, [teamParticipants, teamMembers, teamMemberMappings, dispatch])

  if (teamParticipants.length === 0) return null

  const options = teamMembers.map((tm) => ({ id: tm.id, name: importUserLabel(tm) }))

  return (
    <div className="bg-white border border-border rounded-xl px-5 py-4 space-y-3">
      <p className={labelClass}>Map Team Members</p>
      <p className="text-xs text-muted -mt-1">
        Assign each team sender to a user in your workspace.
      </p>
      <div className="space-y-2">
        {teamParticipants.map((p) => {
          const mappedId = teamMemberMappings[p] || ''
          return (
            <div key={p} className="flex items-center gap-3">
              <span className="text-sm text-ink font-medium w-40 truncate">{p}</span>
              <svg
                className="w-4 h-4 text-muted shrink-0"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                viewBox="0 0 24 24"
              >
                <path d="M13 7l5 5-5 5M6 12h12" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <SearchSelect
                options={options}
                value={mappedId}
                onChange={(userId) =>
                  dispatch({ type: 'SET_TEAM_MEMBER_MAPPING', senderName: p, userId })
                }
                placeholder="Select team member..."
                searchPlaceholder="Search team members..."
                ariaLabel={`Map ${p}`}
                variant="form"
                className="flex-1"
              />
            </div>
          )
        })}
      </div>
    </div>
  )
}
