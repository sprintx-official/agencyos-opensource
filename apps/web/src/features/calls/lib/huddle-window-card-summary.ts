import type { HuddleWindowCallState, HuddleWindowPerson } from '../store/huddle-store'

export interface HuddleWindowCardSummary {
  title: string
  status: string | null
  avatar: HuddleWindowPerson | null
  speaking: boolean
}

function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] || name
}

function joinNames(people: HuddleWindowPerson[]): string {
  if (people.length === 1) return people[0].name
  const names = people.slice(0, 2).map((p) => firstName(p.name))
  const extra = people.length - names.length
  return extra > 0 ? `${names.join(', ')} +${extra}` : names.join(', ')
}

export function getHuddleWindowCardSummary(
  call: HuddleWindowCallState | undefined,
): HuddleWindowCardSummary {
  if (!call) {
    return { title: 'Huddle', status: null, avatar: null, speaking: false }
  }
  const shown = call.people.length > 0 ? call.people : call.ringing
  const ringingOnly = call.people.length === 0 && call.ringing.length > 0
  const parts: string[] = []
  if (ringingOnly) parts.push('Ringing…')
  else if (call.people.length === 0) parts.push('Waiting for others')
  if (!call.micOn) parts.push('Muted')
  return {
    title: shown.length > 0 ? joinNames(shown) : 'Huddle',
    status: parts.length > 0 ? parts.join(' · ') : null,
    avatar: shown[0] ?? null,
    speaking: call.people.some((p) => p.speaking),
  }
}
