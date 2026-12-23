export type HuddleViewMode = 'speaker' | 'grid'

interface StageInput {
  participantIds: string[]
  localId: string | null
  pinnedIds: ReadonlySet<string>
  focusedId: string | null
  activeSpeakerId: string | null
  previousStageId: string | null
}

export interface HuddleStageLayout {
  stageId: string | null
  stripIds: string[]
  floatingSelfId: string | null
}

function pickStageId(input: StageInput): string | null {
  const present = new Set(input.participantIds)
  const isRemote = (id: string | null): id is string =>
    !!id && present.has(id) && id !== input.localId

  if (input.focusedId && present.has(input.focusedId)) return input.focusedId
  const pinned = input.participantIds.find((id) => input.pinnedIds.has(id))
  if (pinned) return pinned
  if (isRemote(input.activeSpeakerId)) return input.activeSpeakerId
  if (isRemote(input.previousStageId)) return input.previousStageId
  return input.participantIds.find((id) => id !== input.localId) ?? input.participantIds[0] ?? null
}

export function getHuddleStageLayout(input: StageInput): HuddleStageLayout {
  const stageId = pickStageId(input)
  const others = input.participantIds.filter((id) => id !== stageId)
  const isOneToOne =
    input.participantIds.length === 2 && !!input.localId && others[0] === input.localId

  if (isOneToOne) return { stageId, stripIds: [], floatingSelfId: input.localId }
  return { stageId, stripIds: others, floatingSelfId: null }
}

const VIEW_MODES: readonly HuddleViewMode[] = ['speaker', 'grid']

export function parseHuddleViewMode(raw: string | null | undefined): HuddleViewMode {
  return VIEW_MODES.includes(raw as HuddleViewMode) ? (raw as HuddleViewMode) : 'speaker'
}
