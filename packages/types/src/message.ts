import type { BlockerStatus } from './blocker'
import type { TaskStatus } from './task'
import type { UserPublic } from './user'

export type SenderType = 'TEAM_MEMBER' | 'CLIENT_CONTACT' | 'EXTERNAL'
export type ConversationType = 'IMPORTED' | 'PROJECT_CHAT' | 'CHANNEL' | 'DIRECT'
export type ImportBatchStatus = 'PENDING' | 'PARSED' | 'REVIEWED' | 'IMPORTED' | 'FAILED'
export type MessageType = 'TEXT' | 'FILE' | 'MEETING_TRANSCRIPT' | 'SYSTEM' | 'HUDDLE_STARTED'
export type ParseConfidence = 'HIGH' | 'MEDIUM' | 'LOW'

export type SystemCardType = 'VIDEO_CALL' | 'CUSTOM_OFFER' | 'ORDER_REQUEST'

export type CredentialType =
  | 'API_KEY'
  | 'LOGIN'
  | 'URL'
  | 'DATABASE'
  | 'SSH_KEY'
  | 'ENV_VAR'
  | 'OTHER'

export interface DetectedCredential {
  label: string
  type: CredentialType
  value: Record<string, string | null>
  maskedValue?: Record<string, string | null>
  sourceMessageIndex: number | null
  context: string
  action: 'CREATE' | 'UPDATE'
  existingLabel: string | null
}

export interface CredentialShareInfo {
  id: string
  credentialId: string
  userId: string
  level: 'VIEWER' | 'EDITOR'
  createdAt: string
  user: {
    id: string
    firstName: string
    lastName: string
    avatarUrl: string | null
  }
}

export interface CredentialInfo {
  id: string
  accountId: string
  projectId: string | null
  environmentId: string | null
  label: string
  type: CredentialType
  value: Record<string, string | null>
  source: string | null
  restricted: boolean
  extractedFromMessageId: string | null
  createdById: string
  createdAt: string
  updatedAt: string
  createdBy?: { id: string; firstName: string; lastName: string }
  project?: { id: string; name: string } | null
  shares?: CredentialShareInfo[]
  canEdit?: boolean
  canManage?: boolean
}

export interface ReplyQuote {
  quotedSender: string
  quotedText: string
}

export interface ParsedMessage {
  agentReview?: import('./agent-review').AgentReviewInput
  senderName: string
  content: string
  sentAt: string | null
  confidence: ParseConfidence
  platform: string
  messageType?: 'TEXT' | 'SYSTEM' | 'FILE'
  senderType?: SenderType
  senderId?: string | null
  accountContactId?: string | null
  attachmentRefs?: string[]
  replyQuote?: ReplyQuote
  systemCardType?: SystemCardType
  systemCardData?: Record<string, string | null>
  isInternal?: boolean
  gig?: { title: string; isPromoted?: boolean } | null
}

export interface DetectedGig {
  title: string
  platform: string
  url: string | null
  imageUrl: string | null
}

export type ParseWarningSeverity = 'INFO' | 'WARNING'

export type ParseWarningType =
  | 'TRUNCATED_CONTENT'
  | 'MISSING_IMAGE'
  | 'LINK_SCANNING'
  | 'INTERNAL_MESSAGE'
  | 'NOISE_STRIPPED'
  | 'DUPLICATE_CALL_CARD'

export interface ParseWarning {
  type: ParseWarningType
  severity: ParseWarningSeverity
  message: string
  line?: number
  messageIndex?: number
}

export type ActionPromptType = 'MEETING' | 'OFFER' | 'FILE_UPLOAD' | 'BRIEF' | 'GIG'

export interface ActionPrompt {
  type: ActionPromptType
  title: string
  sourceMessageIndex: number
  data: Record<string, unknown>
  required: boolean
}

export interface DetectedBrief {
  title: string
  description: string
  budget: number | null
  budgetType: 'FIXED' | 'HOURLY' | null
  budgetRaw: string
  deliveryDays: number | null
  deliveryRaw: string
  companyWebsite: string | null
  industry: string | null
  techStack: string[]
  responseCount: number | null
  references: string[]
  additionalInfo: string | null
  briefResponseMessageIndex: number | null
}

export interface DetectedMeeting {
  senderName: string
  sentAt: string | null
  duration: string | null
  hasRecording: boolean
  rawContent: string
}

export interface ParseResult {
  messages: ParsedMessage[]
  detectedMeetings: DetectedMeeting[]
  detectedCredentials: DetectedCredential[]
  detectedGig: DetectedGig | null
  detectedBriefs: DetectedBrief[]
  warnings: ParseWarning[]
  actionPrompts: ActionPrompt[]
  stats: {
    count: number
    newCount?: number
    duplicateCount?: number
    participants: string[]
    dateRange: { start: string | null; end: string | null }
    confidenceCounts: { high: number; medium: number; low: number }
  }
  fiverrMetadata?: { accountHandle: string | null; proTier: string | null }
}

export type ImportJobStatusDTO =
  | { jobId: string; status: 'PENDING' | 'PROCESSING' }
  | { jobId: string; status: 'COMPLETED'; result: unknown }
  | { jobId: string; status: 'FAILED'; errorMessage: string }

export interface ConversationInfo {
  teamsChatId?: string
  teamsWebUrl?: string | null
  id: string
  type: ConversationType
  accountId: string | null
  accountContactId: string | null
  projectId: string | null
  platform: string | null
  title: string | null
  avatarUrl?: string | null
  createdAt: string
  updatedAt: string
  isPinned: boolean
  account: { id: string; name: string } | null
  accountContact?: { id: string; name: string } | null
  project?: { id: string; name: string; status: string; avatarUrl?: string | null } | null
  salesChannel: {
    id: string
    name: string
    platform: string
    url: string | null
    imageUrl: string | null
    type: string
  } | null
  createdBy?: { id: string; firstName: string; lastName: string } | null
  members?: Array<{
    userId: string
    user: { id: string; firstName: string; lastName: string; avatarUrl: string | null }
  }>
  lastMessage?: {
    id: string
    content: string
    sentAt: string
    senderType: string
    externalSenderName?: string | null
  } | null
  messageCount: number
  unreadCount?: number
  headSeq?: number
  lastReadSeq?: number
  isMember?: boolean
}

export interface MessageInfo {
  id: string
  conversationId: string
  senderType: SenderType
  senderId: string | null
  accountContactId: string | null
  externalSenderName: string | null
  content: string
  platform: string
  messageType: MessageType
  sentAt: string
  importedAt: string | null
  importBatchId: string | null
  deliverableId: string | null
  projectId: string | null
  accountId: string
  metadata?: Record<string, unknown>
  createdAt: string
  isEdited: boolean
  sender?: UserPublic | null
  accountContact?: { id: string; name: string; email?: string | null } | null
  attachments?: { id: string; fileName: string; fileType: string; fileSize: number }[]
}

export interface MessageReferenceFile {
  type: 'file'
  id: string
  allowed: true
  fileName: string
  fileSize: number
  mimeType: string
  storageUrl: string | null
}

export interface MessageReferenceDoc {
  type: 'doc'
  id: string
  allowed: true
  title: string
  lastEditedAt: string
  lastEditedBy: { id: string; firstName: string; lastName: string } | null
}

export interface MessageReferenceBlocker {
  type: 'blocker'
  id: string
  allowed: true
  title: string
  blockerFrom: string | null
  description: string | null
  status: BlockerStatus
  dueDate: string | null
  assignedTo: { id: string; firstName: string; lastName: string; avatarUrl: string | null } | null
  projectId: string | null
}

export interface MessageReferenceLocked {
  type: 'file' | 'doc'
  id: string
  allowed: false
}

export interface MessageReferenceBlockerLocked {
  type: 'blocker'
  id: string
  allowed: false
  /** false => the blocker was deleted or no longer exists; true => it exists but the viewer can't see it. */
  exists: boolean
}

export interface MessageReferenceTask {
  type: 'task'
  id: string
  allowed: true
  title: string
  description: string | null
  status: TaskStatus
  dueDate: string | null
  assignedTo: { id: string; firstName: string; lastName: string; avatarUrl: string | null } | null
  projectId: string | null
}

export interface MessageReferenceTaskLocked {
  type: 'task'
  id: string
  allowed: false
  /** false => the task was deleted or no longer exists; true => it exists but the viewer can't see it. */
  exists: boolean
}

export type MessageReferenceHydrated =
  | MessageReferenceFile
  | MessageReferenceDoc
  | MessageReferenceBlocker
  | MessageReferenceTask
  | MessageReferenceLocked
  | MessageReferenceBlockerLocked
  | MessageReferenceTaskLocked

export type MediaTab = 'media' | 'files' | 'links'

export interface MediaScope {
  conversationId: string
}

export interface MediaSender {
  name: string
  avatarUrl: string | null
}

export interface MediaAttachmentItem {
  type: 'attachment'
  messageId: string
  sentAt: string
  sender: MediaSender
  attachment: {
    fileId: string
    fileName: string
    fileSize: number
    mimeType: string
    previewUrl: string | null
  }
}

export interface LinkItem {
  type: 'link'
  messageId: string
  sentAt: string
  sender: MediaSender
  url: string
  contentSnippet: string
}

export type MediaItem = MediaAttachmentItem | LinkItem

export interface MediaListResponse {
  data: MediaItem[]
  hasMore: boolean
  nextCursor?: { sentAt: string; id: string }
}
