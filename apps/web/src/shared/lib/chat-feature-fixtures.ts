import type {
  ChatFileAttachmentInput,
  ChatSendPayload,
  ChatWireMessage,
  MessageReferenceHydrated,
} from '@agencyos/types'

export const CHAT_FEATURE_MATRIX = {
  conversationId: 'conversation-feature-1',
  parentMessageId: 'parent-message-1',
  clientMessageId: 'client-message-feature-1',
  senderId: 'sender-1',
  sender: {
    id: 'sender-1',
    firstName: 'Ayesha',
    lastName: 'Kerr',
    avatarUrl: null,
  },
  formattedContent:
    '**Ship** *today* with `safe retry`\n@Ayesha Kerr @here\n[doc: Launch Spec]\n[task: QA Checklist]',
  mentions: { userIds: ['sender-1'] as string[], everyone: false, here: true },
  references: [
    { type: 'doc', id: 'doc-1' },
    { type: 'task', id: 'task-1' },
  ] as Array<{ type: 'doc' | 'task'; id: string }>,
  imageAttachment: {
    fileId: 'image-1',
    fileName: 'diagram.png',
    fileSize: 34123,
    mimeType: 'image/png',
    fileType: 'IMAGE',
    storageUrl: 'https://cdn.example/diagram.png',
    previewUrl: 'https://cdn.example/diagram-preview.png',
    width: 1280,
    height: 720,
  } satisfies ChatFileAttachmentInput,
  fileAttachment: {
    fileId: 'file-1',
    fileName: 'roadmap.pdf',
    fileSize: 88991,
    mimeType: 'application/pdf',
    fileType: 'DOCUMENT',
    storageUrl: 'https://cdn.example/roadmap.pdf',
  } satisfies ChatFileAttachmentInput,
  gifAttachment: {
    fileId: 'gif-1',
    fileName: 'celebrate.gif',
    fileSize: 2048,
    mimeType: 'image/gif',
    fileType: 'IMAGE',
    storageUrl: 'https://cdn.example/celebrate.gif',
    previewUrl: 'https://cdn.example/celebrate.gif',
    width: 480,
    height: 270,
    durationMs: 1200,
  } satisfies ChatFileAttachmentInput,
  reactionEmoji: ':white_check_mark:',
}

export const chatFeatureMatrixSendPayload: ChatSendPayload = {
  conversationId: CHAT_FEATURE_MATRIX.conversationId,
  content: CHAT_FEATURE_MATRIX.formattedContent,
  parentMessageId: CHAT_FEATURE_MATRIX.parentMessageId,
  mentions: CHAT_FEATURE_MATRIX.mentions,
  references: CHAT_FEATURE_MATRIX.references,
  fileAttachments: [
    CHAT_FEATURE_MATRIX.imageAttachment,
    CHAT_FEATURE_MATRIX.fileAttachment,
    CHAT_FEATURE_MATRIX.gifAttachment,
  ],
  clientMessageId: CHAT_FEATURE_MATRIX.clientMessageId,
}

const chatFeatureMatrixReferences: MessageReferenceHydrated[] = [
  {
    type: 'doc',
    id: 'doc-1',
    allowed: true,
    title: 'Launch Spec',
    lastEditedAt: '2026-06-09T08:00:00.000Z',
    lastEditedBy: {
      id: 'sender-1',
      firstName: 'Ayesha',
      lastName: 'Kerr',
    },
  },
  {
    type: 'task',
    id: 'task-1',
    allowed: true,
    title: 'QA Checklist',
    description: null,
    status: 'IN_PROGRESS',
    dueDate: null,
    assignedTo: {
      id: 'sender-1',
      firstName: 'Ayesha',
      lastName: 'Kerr',
      avatarUrl: null,
    },
    projectId: 'project-1',
  },
]

export const chatFeatureMatrixWireMessage: ChatWireMessage = {
  id: 'message-feature-1',
  conversationId: CHAT_FEATURE_MATRIX.conversationId,
  serverSeq: 77,
  updatedSeq: 77,
  clientMessageId: CHAT_FEATURE_MATRIX.clientMessageId,
  senderId: CHAT_FEATURE_MATRIX.senderId,
  senderType: 'TEAM_MEMBER',
  content: CHAT_FEATURE_MATRIX.formattedContent,
  messageType: 'FILE',
  sentAt: '2026-06-09T08:00:00.000Z',
  parentMessageId: CHAT_FEATURE_MATRIX.parentMessageId,
  alsoSendToMain: false,
  isEdited: false,
  editedAt: null,
  deletedAt: null,
  isPinned: true,
  threadReplyCount: 2,
  lastThreadReplyAt: '2026-06-09T08:05:00.000Z',
  metadata: {
    mentions: CHAT_FEATURE_MATRIX.mentions,
    references: CHAT_FEATURE_MATRIX.references,
    files: [
      CHAT_FEATURE_MATRIX.imageAttachment,
      CHAT_FEATURE_MATRIX.fileAttachment,
      CHAT_FEATURE_MATRIX.gifAttachment,
    ],
  },
  sender: CHAT_FEATURE_MATRIX.sender,
  reactions: [
    {
      emoji: CHAT_FEATURE_MATRIX.reactionEmoji,
      userId: 'sender-1',
      user: { id: 'sender-1' },
    },
    {
      emoji: CHAT_FEATURE_MATRIX.reactionEmoji,
      userId: 'user-2',
      user: { id: 'user-2' },
    },
  ],
  references: chatFeatureMatrixReferences,
}
