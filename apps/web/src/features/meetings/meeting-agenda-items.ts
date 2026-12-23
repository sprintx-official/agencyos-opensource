export interface MeetingAgendaItem {
  id: string
  text: string
  completed: boolean
}

const checklistPattern = /^- \[([ xX])\] (.*)$/

export function parseMeetingAgenda(value: string | null | undefined): MeetingAgendaItem[] {
  const text = value?.trim()
  if (!text) return []

  const lines = text.split('\n')
  const checklistItems = lines.map((line, index) => {
    const match = line.match(checklistPattern)
    if (!match) return null
    return { id: `agenda-${index}`, text: match[2], completed: match[1].toLowerCase() === 'x' }
  })

  if (checklistItems.every(Boolean)) return checklistItems as MeetingAgendaItem[]

  return [{ id: 'agenda-0', text, completed: false }]
}

export function serializeMeetingAgenda(items: MeetingAgendaItem[]) {
  return items
    .filter((item) => Boolean(item.text.trim()))
    .map((item) => `- [${item.completed ? 'x' : ' '}] ${item.text.trim()}`)
    .join('\n')
}
