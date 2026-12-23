import type { ParsedMessage, DetectedMeeting, UserRole, UserStatus } from '@agencyos/types'

export interface TeamMemberOption {
  id: string
  firstName: string
  lastName: string
  role: UserRole
  status: UserStatus
}

export type ParsedMessageWithDup = ParsedMessage & { _duplicate?: boolean }

export interface DetectResult {
  isNew: boolean
  handle: string
  accountContact: { id: string; name: string } | null
  account: { id: string; name: string } | null
  conversation: { id: string; messageCount: number } | null
  participantMappings: Record<string, { type: string; id: string | null }> | null
  proTier: string | null
}

type ImportPhase = 'paste' | 'review' | 'success'

export interface ImportState {
  phase: ImportPhase
  platform: 'FIVERR' | 'WHATSAPP'
  rawContent: string
  accountHandle: string
  detectResult: DetectResult | null
  detecting: boolean
  reparseConversationId: string | null
  appendMode: boolean
  appendAccountName: string | null
  appendPlatform: string | null
  clientMode: 'existing' | 'new'
  existingClientId: string
  newClientName: string
  newClientCountry: string
  createProject: boolean
  newProjectName: string
  messages: ParsedMessageWithDup[]
  noise: { count: number; lines: string[] }
  detectedGig: { title: string } | null
  detectedMeetings: DetectedMeeting[]
  isPromoted: boolean
  noiseOpen: boolean
  pasteExpanded: boolean
  senderOverrides: Record<number, string>
  teamMemberMappings: Record<string, string>
  attachmentFiles: Record<string, File>
  importedCount: number
  importedConversationId: string | null
  importedAccountId: string | null
  createOpportunity: boolean
  opportunityType: 'JOB' | 'INBOUND_INQUIRY' | 'OUTBOUND_INQUIRY'
  opportunityTitle: string
  opportunityDescription: string
  opportunityBudget: string
  opportunityBudgetType: string
}

export type ImportAction =
  | { type: 'SET_AGENT_REVIEW'; index: number; review: NonNullable<ParsedMessage['agentReview']> }
  | { type: 'SET_RAW_CONTENT'; payload: string }
  | { type: 'SET_DETECTING'; payload: boolean }
  | { type: 'SET_DETECT_RESULT'; payload: { result: DetectResult | null; accountHandle: string } }
  | { type: 'SET_REPARSE_CLIENT'; payload: { accountId: string; conversationId: string } }
  | {
      type: 'SET_APPEND_CONTEXT'
      payload: {
        accountId: string
        conversationId: string
        accountHandle: string
        accountName: string | null
        platform: string | null
      }
    }
  | {
      type: 'SET_REPARSE_DETECT'
      payload: {
        detectResult: DetectResult
        clientMode: 'existing' | 'new'
        existingClientId: string
      }
    }
  | {
      type: 'PARSE_SUCCESS'
      payload: {
        messages: ParsedMessageWithDup[]
        noise: { count: number; lines: string[] }
        detectedGig: { title: string } | null
        detectedMeetings: DetectedMeeting[]
        isPromoted: boolean
      }
    }
  | { type: 'SET_CLIENT_MODE'; payload: 'existing' | 'new' }
  | { type: 'SET_CLIENT_FIELD'; field: string; value: unknown }
  | { type: 'SET_SENDER_OVERRIDE'; index: number; value: string }
  | { type: 'SET_ATTACHMENT_FILE'; key: string; file: File }
  | { type: 'SET_TEAM_MEMBER_MAPPING'; senderName: string; userId: string }
  | { type: 'TOGGLE_NOISE' }
  | { type: 'TOGGLE_PASTE_EXPANDED' }
  | { type: 'SET_PASTE_EXPANDED'; payload: boolean }
  | { type: 'SET_PHASE'; payload: ImportPhase }
  | { type: 'SET_PLATFORM'; payload: 'FIVERR' | 'WHATSAPP' }
  | {
      type: 'IMPORT_SUCCESS'
      payload: { count: number; conversationId: string | null; accountId: string | null }
    }
  | { type: 'RESET' }

export const initialState: ImportState = {
  phase: 'paste',
  platform: 'FIVERR',
  rawContent: '',
  accountHandle: '',
  detectResult: null,
  detecting: false,
  reparseConversationId: null,
  appendMode: false,
  appendAccountName: null,
  appendPlatform: null,
  clientMode: 'new',
  existingClientId: '',
  newClientName: '',
  newClientCountry: '',
  createProject: false,
  newProjectName: '',
  messages: [],
  noise: { count: 0, lines: [] },
  detectedGig: null,
  detectedMeetings: [],
  isPromoted: false,
  noiseOpen: false,
  pasteExpanded: false,
  senderOverrides: {},
  teamMemberMappings: {},
  attachmentFiles: {},
  importedCount: 0,
  importedConversationId: null,
  importedAccountId: null,
  createOpportunity: false,
  opportunityType: 'INBOUND_INQUIRY',
  opportunityTitle: '',
  opportunityDescription: '',
  opportunityBudget: '',
  opportunityBudgetType: '',
}

export function importReducer(state: ImportState, action: ImportAction): ImportState {
  switch (action.type) {
    case 'SET_AGENT_REVIEW':
      return {
        ...state,
        messages: state.messages.map((message, index) =>
          index === action.index ? { ...message, agentReview: action.review } : message,
        ),
      }
    case 'SET_RAW_CONTENT':
      return { ...state, rawContent: action.payload }
    case 'SET_DETECTING':
      return { ...state, detecting: action.payload }
    case 'SET_DETECT_RESULT': {
      const { result, accountHandle } = action.payload
      const updates: Partial<ImportState> = {
        detectResult: result,
        accountHandle,
        detecting: false,
      }
      if (result && !result.isNew && result.account) {
        updates.clientMode = 'existing'
        updates.existingClientId = result.account.id
      } else if (result) {
        updates.clientMode = 'new'
        updates.newClientName = accountHandle
      }
      return { ...state, ...updates }
    }
    case 'SET_REPARSE_CLIENT':
      return {
        ...state,
        reparseConversationId: action.payload.conversationId,
        clientMode: 'existing',
        existingClientId: action.payload.accountId,
      }
    case 'SET_APPEND_CONTEXT':
      return {
        ...state,
        reparseConversationId: action.payload.conversationId,
        appendMode: true,
        appendAccountName: action.payload.accountName,
        appendPlatform: action.payload.platform,
        accountHandle: action.payload.accountHandle,
        clientMode: 'existing',
        existingClientId: action.payload.accountId,
        platform: action.payload.platform?.toUpperCase() === 'WHATSAPP' ? 'WHATSAPP' : 'FIVERR',
      }
    case 'SET_REPARSE_DETECT':
      return {
        ...state,
        detectResult: action.payload.detectResult,
        clientMode: action.payload.clientMode,
        existingClientId: action.payload.existingClientId,
      }
    case 'PARSE_SUCCESS':
      return {
        ...state,
        messages: action.payload.messages,
        noise: action.payload.noise,
        detectedGig: action.payload.detectedGig,
        detectedMeetings: action.payload.detectedMeetings,
        isPromoted: action.payload.isPromoted,
        senderOverrides: {},
        attachmentFiles: {},
        phase: 'review',
      }
    case 'SET_CLIENT_MODE':
      return { ...state, clientMode: action.payload }
    case 'SET_CLIENT_FIELD':
      return { ...state, [action.field]: action.value }
    case 'SET_SENDER_OVERRIDE':
      return {
        ...state,
        senderOverrides: { ...state.senderOverrides, [action.index]: action.value },
      }
    case 'SET_ATTACHMENT_FILE':
      return { ...state, attachmentFiles: { ...state.attachmentFiles, [action.key]: action.file } }
    case 'SET_TEAM_MEMBER_MAPPING':
      return {
        ...state,
        teamMemberMappings: { ...state.teamMemberMappings, [action.senderName]: action.userId },
      }
    case 'TOGGLE_NOISE':
      return { ...state, noiseOpen: !state.noiseOpen }
    case 'TOGGLE_PASTE_EXPANDED':
      return { ...state, pasteExpanded: !state.pasteExpanded }
    case 'SET_PASTE_EXPANDED':
      return { ...state, pasteExpanded: action.payload }
    case 'SET_PHASE':
      return { ...state, phase: action.payload }
    case 'SET_PLATFORM':
      return {
        ...state,
        platform: action.payload,
        ...(action.payload === 'WHATSAPP'
          ? { detectResult: null, accountHandle: '', detecting: false }
          : {}),
      }
    case 'IMPORT_SUCCESS':
      return {
        ...state,
        phase: 'success',
        importedCount: action.payload.count,
        importedConversationId: action.payload.conversationId,
        importedAccountId: action.payload.accountId,
      }
    case 'RESET':
      return { ...initialState }
    default:
      return state
  }
}
