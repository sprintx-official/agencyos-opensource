import type { DetectResult, ImportState, ParsedMessageWithDup } from '../types'

export function matchWhatsAppMediaToMessages(
  messages: ParsedMessageWithDup[],
  media: Map<string, File>,
): Array<{ key: string; file: File }> {
  const matches: Array<{ key: string; file: File }> = []
  messages.forEach((m, msgIdx) => {
    m.attachmentRefs?.forEach((ref, refIdx) => {
      const file = media.get(ref) ?? media.get(ref.toLowerCase())
      if (file) matches.push({ key: `${msgIdx}-${refIdx}`, file })
    })
  })
  return matches
}

export function buildParticipantMappings(
  participants: string[],
  messages: ParsedMessageWithDup[],
  detectResult: DetectResult | null,
  teamMemberMappings: Record<string, string>,
): Record<string, { type: string; id: string | null }> {
  return Object.fromEntries(
    participants.map((p) => {
      const msg = messages.find((m) => m.senderName === p)
      if (msg?.senderType === 'TEAM_MEMBER' && Object.hasOwn(teamMemberMappings, p))
        return [p, { type: 'TEAM_MEMBER', id: teamMemberMappings[p] || null }]
      if (detectResult?.participantMappings?.[p]) return [p, detectResult.participantMappings[p]]
      if (msg?.senderType === 'TEAM_MEMBER') return [p, { type: 'TEAM_MEMBER', id: null }]
      return [p, { type: 'CLIENT_CONTACT', id: null }]
    }),
  )
}

interface BuildImportRequestBodyParams {
  state: ImportState
  newMessages: ParsedMessageWithDup[]
  participantMappings: Record<string, { type: string; id: string | null }>
}

export function buildImportRequestBody({
  state,
  newMessages,
  participantMappings,
}: BuildImportRequestBodyParams): Record<string, unknown> {
  const body: Record<string, unknown> = {
    platform: state.platform,
    rawContent: state.rawContent,
    messages: newMessages.map((msg) => {
      const originalIdx = state.messages.indexOf(msg)
      return { ...msg, senderName: state.senderOverrides[originalIdx] ?? msg.senderName }
    }),
    participantMappings,
    accountHandle: state.accountHandle,
  }
  if (state.clientMode === 'existing') {
    body.accountId = state.existingClientId
  } else {
    body.newAccount = {
      name: state.newClientName || state.accountHandle,
      country: state.newClientCountry,
      contactName: state.accountHandle,
    }
  }
  if (state.createProject && state.newProjectName.trim()) {
    body.newProject = { name: state.newProjectName }
  }
  if (state.detectedGig) {
    body.newGig = { title: state.detectedGig.title, platform: 'FIVERR' }
  }
  if (state.detectResult?.proTier) {
    body.proTier = state.detectResult.proTier
  }
  if (state.detectedMeetings.length > 0) {
    body.detectedMeetings = state.detectedMeetings
  }
  return body
}

export function remapAttachmentFiles(
  messages: ParsedMessageWithDup[],
  attachmentFiles: Record<string, File>,
): Record<string, File> {
  const fullToNewIdx = new Map<number, number>()
  let newIdxCounter = 0
  messages.forEach((m, fullIdx) => {
    if (m._duplicate) return
    fullToNewIdx.set(fullIdx, newIdxCounter)
    newIdxCounter++
  })
  const remapped: Record<string, File> = {}
  for (const [key, file] of Object.entries(attachmentFiles)) {
    const [fullIdxStr, refIdx] = key.split('-')
    const newIdx = fullToNewIdx.get(Number(fullIdxStr))
    if (newIdx === undefined) continue
    remapped[`${newIdx}-${refIdx}`] = file
  }
  return remapped
}
