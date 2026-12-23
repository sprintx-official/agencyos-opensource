import { useImportTeamMembers } from './use-import-team-members'
import { useCallback, useEffect, useMemo, useRef, useReducer } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import { api } from '@/shared/lib/api'
import { importReducer, initialState } from '../types'
import { extractHandle } from '../extract-handle'
import type { DetectResult, ParsedMessageWithDup } from '../types'
import { unzipWhatsAppExport } from '../whatsapp-zip'
import { uploadAttachmentsChunked } from '../upload-attachments'
import { parseImport, reparseImportConversation } from '../import-parse'
import type { DetectedMeeting } from '@agencyos/types'
import {
  buildImportRequestBody,
  buildParticipantMappings,
  matchWhatsAppMediaToMessages,
  remapAttachmentFiles,
} from './use-import-flow.helpers'

interface UseImportFlowParams {
  conversationId?: string | null
  mode?: 'append' | 'reparse' | null
}

export function useImportFlow({ conversationId, mode }: UseImportFlowParams = {}) {
  const reparseLoaded = useRef(false)
  const [state, dispatch] = useReducer(importReducer, initialState)

  const { data: accounts = [] } = useQuery<Array<{ id: string; name: string; status: string }>>({
    queryKey: ['accounts', 'options'],
    queryFn: async () => {
      const r = await api.get('/accounts/options')
      return r.data.data
    },
    staleTime: 5 * 60 * 1000,
  })
  const accountsRef = useRef(accounts)
  accountsRef.current = accounts
  const whatsappZipMediaRef = useRef<Map<string, File>>(new Map())

  const runDetect = useCallback(async (text: string, explicitHandle?: string) => {
    const handle = explicitHandle ?? extractHandle(text)
    if (!handle) {
      dispatch({ type: 'SET_DETECT_RESULT', payload: { result: null, accountHandle: '' } })
      return
    }
    dispatch({ type: 'SET_DETECTING', payload: true })
    try {
      const res = await api.get('/import/detect', { params: { handle, platform: 'FIVERR' } })
      dispatch({
        type: 'SET_DETECT_RESULT',
        payload: { result: res.data.data as DetectResult, accountHandle: handle },
      })
    } catch {
      dispatch({ type: 'SET_DETECT_RESULT', payload: { result: null, accountHandle: handle } })
    }
  }, [])

  useEffect(() => {
    if (
      !state.rawContent.trim() ||
      state.phase !== 'paste' ||
      state.reparseConversationId ||
      state.platform !== 'FIVERR'
    )
      return
    const timer = setTimeout(() => runDetect(state.rawContent), 300)
    return () => clearTimeout(timer)
  }, [state.rawContent, state.phase, state.reparseConversationId, state.platform, runDetect])

  useEffect(() => {
    const convId = conversationId
    if (!convId || reparseLoaded.current) return
    reparseLoaded.current = true
    const isAppendMode = mode === 'append'
    dispatch({ type: 'SET_CLIENT_FIELD', field: 'reparseConversationId', value: convId })
    ;(async () => {
      try {
        const res = await api.get(`/import/conversations/${convId}/import-source`)
        const source = res.data.data as {
          rawContent: string
          platform: string
          accountId: string
          projectId: string | null
          accountHandle: string | null
        }
        const sourcePlatform = source.platform?.toUpperCase() === 'WHATSAPP' ? 'WHATSAPP' : 'FIVERR'
        dispatch({ type: 'SET_PLATFORM', payload: sourcePlatform })
        if (isAppendMode) {
          const accountName =
            accountsRef.current.find((a) => a.id === source.accountId)?.name ?? null
          dispatch({
            type: 'SET_APPEND_CONTEXT',
            payload: {
              accountId: source.accountId,
              conversationId: convId,
              accountHandle: source.accountHandle ?? '',
              accountName,
              platform: source.platform,
            },
          })
          return
        }
        if (source.rawContent) {
          dispatch({ type: 'SET_RAW_CONTENT', payload: source.rawContent })
          if (source.accountId) {
            dispatch({
              type: 'SET_REPARSE_CLIENT',
              payload: { accountId: source.accountId, conversationId: convId },
            })
          }
          const handle = sourcePlatform === 'FIVERR' ? extractHandle(source.rawContent) : null
          if (handle) {
            dispatch({ type: 'SET_CLIENT_FIELD', field: 'accountHandle', value: handle })
            const detectData = await api
              .get('/import/detect', { params: { handle, platform: 'FIVERR' } })
              .then((res) => res.data.data as DetectResult)
              .catch(() => null)
            if (detectData) {
              if (detectData.isNew && source.accountId) {
                dispatch({
                  type: 'SET_REPARSE_DETECT',
                  payload: {
                    detectResult: {
                      ...detectData,
                      isNew: false,
                      conversation: { id: convId, messageCount: 0 },
                    },
                    clientMode: 'existing',
                    existingClientId: source.accountId,
                  },
                })
              } else if (!detectData.isNew && detectData.account) {
                dispatch({
                  type: 'SET_REPARSE_DETECT',
                  payload: {
                    detectResult: detectData,
                    clientMode: 'existing',
                    existingClientId: detectData.account.id,
                  },
                })
              } else {
                dispatch({ type: 'SET_CLIENT_FIELD', field: 'detectResult', value: detectData })
              }
            }
          }
          try {
            const result = await parseImport({
              platform: sourcePlatform,
              rawContent: source.rawContent,
              conversationId: convId,
            })
            dispatch({
              type: 'PARSE_SUCCESS',
              payload: {
                messages: result.messages,
                noise: result.noise || { count: 0, lines: [] },
                detectedGig: result.detectedGig || null,
                detectedMeetings: result.detectedMeetings || [],
                isPromoted: result.metadata?.isPromoted || false,
              },
            })
          } catch {
            toast.error('Failed to parse stored chat')
          }
        }
      } catch {
        toast.error('Could not load stored chat for this conversation')
      }
    })()
  }, [conversationId, mode])

  useEffect(() => {
    if (!state.appendMode || state.appendAccountName || !state.existingClientId) return
    const name = accounts.find((a) => a.id === state.existingClientId)?.name
    if (name) dispatch({ type: 'SET_CLIENT_FIELD', field: 'appendAccountName', value: name })
  }, [accounts, state.appendMode, state.appendAccountName, state.existingClientId])

  const participants = useMemo(() => {
    const set = new Set<string>()
    state.messages.forEach((m) => set.add(m.senderName))
    return Array.from(set)
  }, [state.messages])

  const alreadyImported = useMemo(
    () => state.messages.filter((m) => m._duplicate),
    [state.messages],
  )
  const newMessages = useMemo(() => state.messages.filter((m) => !m._duplicate), [state.messages])

  const effectiveConvId = state.reparseConversationId || state.detectResult?.conversation?.id

  const parseMutation = useMutation({
    mutationFn: async (override?: { rawContent?: string }) =>
      parseImport({
        platform: state.platform,
        rawContent: override?.rawContent ?? state.rawContent,
        conversationId: effectiveConvId,
      }),
    onSuccess: (result) => {
      dispatch({
        type: 'PARSE_SUCCESS',
        payload: {
          messages: (result.messages as ParsedMessageWithDup[]) || [],
          noise: result.noise || { count: 0, lines: [] },
          detectedGig: result.detectedGig || null,
          detectedMeetings: (result.detectedMeetings as DetectedMeeting[]) || [],
          isPromoted:
            (result.metadata as { isPromoted?: boolean } | undefined)?.isPromoted || false,
        },
      })
      if (state.platform === 'WHATSAPP' && whatsappZipMediaRef.current.size > 0) {
        const matches = matchWhatsAppMediaToMessages(
          result.messages as ParsedMessageWithDup[],
          whatsappZipMediaRef.current,
        )
        matches.forEach(({ key, file }) => dispatch({ type: 'SET_ATTACHMENT_FILE', key, file }))
        whatsappZipMediaRef.current = new Map()
      }
      if (state.appendMode || state.platform !== 'FIVERR') return
      const llmHandle = (result.fiverrMetadata as { accountHandle?: string } | undefined)
        ?.accountHandle
      if (llmHandle && llmHandle !== state.accountHandle) {
        dispatch({ type: 'SET_CLIENT_FIELD', field: 'accountHandle', value: llmHandle })
        runDetect(state.rawContent, llmHandle)
      }
    },
    onError: () => {
      toast.error('Failed to parse chat. Check the format and try again.')
    },
  })

  async function processWhatsAppZip(file: File) {
    const result = await unzipWhatsAppExport(file)
    if ('error' in result) {
      toast.error(result.error)
      return
    }
    whatsappZipMediaRef.current = result.media
    dispatch({ type: 'SET_RAW_CONTENT', payload: result.text })
    parseMutation.mutate({ rawContent: result.text })
  }

  const importMutation = useMutation({
    mutationFn: async () => {
      if (newMessages.length === 0 && effectiveConvId) {
        return { messageCount: 0, reparseResult: await reparseImportConversation(effectiveConvId) }
      }

      const participantMappings = buildParticipantMappings(
        participants,
        state.messages,
        state.detectResult,
        state.teamMemberMappings,
      )
      const body = buildImportRequestBody({ state, newMessages, participantMappings })
      const res = await api.post('/import', body)
      const importResult = res.data.data as {
        conversationId: string
        messageCount: number
        accountId: string | null
        accountContactId: string | null
        salesChannelId: string | null
        messages?: Array<{ id: string }>
      }

      if (state.createOpportunity) {
        try {
          await api.post('/opportunities', {
            type: state.opportunityType,
            title: state.opportunityTitle.trim(),
            description: state.opportunityDescription.trim(),
            platform: state.platform,
            budget: state.opportunityBudget ? Number(state.opportunityBudget) : null,
            budgetType: state.opportunityBudgetType || undefined,
            accountId: importResult.accountId,
            accountContactId: importResult.accountContactId,
            salesChannelId: importResult.salesChannelId,
          })
          toast.success('Opportunity created')
        } catch (err) {
          const e = err as { response?: { data?: { error?: { message?: string } } } }
          toast.warning(
            e.response?.data?.error?.message ||
              'Imported, but could not create opportunity. Add it manually from Opportunities.',
          )
        }
      }

      const remappedAttachmentFiles = remapAttachmentFiles(state.messages, state.attachmentFiles)

      const importedMessages = (res.data.data.messages ?? []) as Array<{ id: string }>
      const total = Object.keys(remappedAttachmentFiles).length
      const progressToastId = total > 0 ? toast.loading(`Uploading attachments… 0/${total}`) : null
      const upload = await uploadAttachmentsChunked({
        attachmentFiles: remappedAttachmentFiles,
        importedMessages,
        onProgress: (done, t) =>
          progressToastId &&
          toast.loading(`Uploading attachments… ${done}/${t}`, { id: progressToastId }),
      })
      if (progressToastId) toast.dismiss(progressToastId)
      if (upload.failedFileNames.length > 0) {
        toast.warning(
          `Imported, but ${upload.failedFileNames.length} attachment${upload.failedFileNames.length === 1 ? '' : 's'} failed to upload (${upload.failedFileNames.slice(0, 3).join(', ')}${upload.failedFileNames.length > 3 ? '…' : ''})`,
        )
      }
      return res.data.data
    },
    onSuccess: (data) => {
      const d = data as {
        messageCount?: number
        conversationId?: string
        accountId?: string | null
        reparseResult?: { messagesUpdated: number }
      }
      if (d.reparseResult) {
        toast.success(
          `Reparsed: ${d.reparseResult.messagesUpdated} message${d.reparseResult.messagesUpdated !== 1 ? 's' : ''} updated`,
        )
      } else if (state.appendMode) {
        toast.success(
          `Added ${d.messageCount} message${d.messageCount === 1 ? '' : 's'} to conversation`,
        )
      } else {
        toast.success(
          state.accountHandle
            ? `Imported ${d.messageCount} new messages for @${state.accountHandle}`
            : `Imported ${d.messageCount} new messages`,
        )
      }
      dispatch({
        type: 'IMPORT_SUCCESS',
        payload: {
          count: d.messageCount || 0,
          conversationId: d.conversationId ?? state.reparseConversationId ?? null,
          accountId: d.accountId ?? null,
        },
      })
    },
    onError: (err) => {
      const e = err as { response?: { data?: { error?: { message?: string } } } }
      toast.error(e.response?.data?.error?.message || 'Import failed')
    },
  })

  const { data: teamMembers = [] } = useImportTeamMembers()

  const teamParticipants = useMemo(() => {
    return participants.filter((p) => {
      const msg = state.messages.find((m) => m.senderName === p)
      return msg?.senderType === 'TEAM_MEMBER'
    })
  }, [participants, state.messages])

  return {
    state,
    dispatch,
    parseMutation,
    importMutation,
    participants,
    alreadyImported,
    newMessages,
    accounts,
    effectiveConvId,
    teamMembers,
    teamParticipants,
    processWhatsAppZip,
  }
}
