import { randomUUID } from 'node:crypto'
import {
  EXTERNAL_RECORDING_STATES,
  isBdEquivalent,
  type ExternalRecordingState,
} from '@agencyos/types'
import type { ExternalMeetingRecording, Prisma } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import { logger } from '../../shared/lib/logger'
import {
  externalRecordingEnabled,
  getAttendeeClient,
  ExternalRecordingError,
  type ProviderBot,
} from './external-recording-client'
import { importExternalRecording } from './external-recording-import'
import { claimExternalImportSlot } from './external-recording-import-slots'
import { generateTranscript } from './meetings-media.service'

const TERMINAL = ['completed', 'failed']
const PROVIDER_TERMINAL = ['ended', 'fatal_error', 'data_deleted']

function activeState(bot: ProviderBot): ExternalRecordingState {
  if (['ready', 'scheduled', 'staged'].includes(bot.state)) return 'joining'
  if (['joining_breakout_room', 'leaving_breakout_room'].includes(bot.state))
    return 'joined_recording'
  if ((EXTERNAL_RECORDING_STATES as readonly string[]).includes(bot.state))
    return bot.state as ExternalRecordingState
  throw new ExternalRecordingError(
    'RECORDER_STATE',
    'Recording service returned an unsupported bot state',
  )
}

export async function reconcileExternalRecording(id: string) {
  const leaseToken = randomUUID()
  const claimed = await prisma.externalMeetingRecording.updateMany({
    where: {
      id,
      state: { notIn: TERMINAL },
      OR: [{ leaseUntil: null }, { leaseUntil: { lt: new Date() } }],
    },
    data: { leaseToken, leaseUntil: new Date(Date.now() + 40 * 60 * 1000) },
  })
  if (!claimed.count) return
  const update = async (data: Prisma.ExternalMeetingRecordingUpdateManyMutationInput) => {
    const result = await prisma.externalMeetingRecording.updateMany({
      where: { id, leaseToken },
      data,
    })
    if (!result.count)
      throw new ExternalRecordingError('LEASE_LOST', 'Recording worker lease was lost')
  }
  let recording: ExternalMeetingRecording | null = null
  let importing = false
  try {
    recording = await prisma.externalMeetingRecording.findUnique({ where: { id } })
    if (!recording) return
    const meeting = await prisma.meeting.findUnique({ where: { id: recording.meetingId } })
    const requester = await prisma.user.findFirst({
      where: { id: recording.requestedById, deletedAt: null, status: 'ACTIVE' },
      select: { id: true, role: true },
    })
    const authorized =
      requester &&
      (requester.role === 'OWNER' ||
        (isBdEquivalent(requester.role) && meeting?.createdById === requester.id))
    const abandoned = !meeting || Boolean(meeting.deletedAt) || !authorized
    const client = getAttendeeClient()
    let bot: ProviderBot | null
    if (recording.botId) {
      bot = await client.getBot(recording.botId)
    } else {
      bot = await client.findBot(recording.id)
      if (!bot && (abandoned || recording.stopRequested)) {
        await update({
          state: 'failed',
          error: 'Recording request was cancelled before the bot joined',
        })
        return
      }
      if (!bot)
        bot = await client.createBot(
          recording.id,
          recording.meetingUrl,
          process.env.ATTENDEE_BOT_NAME || 'AgencyOS Recorder',
        )
      await update({ botId: bot.id })
    }
    if (!PROVIDER_TERMINAL.includes(bot.state)) {
      if (
        (abandoned || recording.stopRequested) &&
        !['leaving', 'post_processing'].includes(bot.state)
      ) {
        bot = await client.leaveBot(bot.id)
      }
      await update({ state: activeState(bot), providerState: bot.state, error: null })
      if (!abandoned && bot.state === 'joined_recording') {
        await prisma.meeting.updateMany({
          where: { id: recording.meetingId, deletedAt: null, actualStartTime: null },
          data: { actualStartTime: new Date() },
        })
      }
      return
    }
    await update({ providerState: bot.state })
    if (abandoned) {
      await update({
        state: 'failed',
        error: 'Recording stopped because the meeting or its owner is no longer available',
      })
      return
    }
    if (!meeting || !requester) return
    if (
      meeting.recordingStorageKey &&
      meeting.recordingStorageKey !== recording.recordingStorageKey
    ) {
      await update({
        state: 'failed',
        error:
          'This meeting already has another recording; the bot recording remains in the recording service',
      })
      return
    }
    let storageKey = recording.recordingStorageKey
    if (!storageKey || meeting.recordingStorageKey !== storageKey) {
      if (bot.recording_state !== 'complete') {
        if (bot.state === 'ended' && bot.recording_state === 'in_progress') {
          await update({ state: 'post_processing', error: null })
          return
        }
        await update({
          state: 'failed',
          error:
            'The bot ended without a complete video recording. Check admission and recording permissions in the recording service.',
        })
        return
      }
      if (!(await claimExternalImportSlot(id, leaseToken))) {
        await update({ state: 'post_processing' })
        return
      }
      importing = true
      const media = await client.getRecording(bot.id)
      storageKey = await importExternalRecording({
        meetingId: recording.meetingId,
        url: media.url,
        actor: { userId: requester.id, role: requester.role },
        prepared: async (key) => {
          await update({ recordingStorageKey: key })
        },
        beforeAttach: async () => {
          const current = await prisma.meeting.findUnique({ where: { id: recording!.meetingId } })
          if (!current || current.deletedAt || current.recordingStorageKey) {
            throw new ExternalRecordingError(
              'RECORDING_CHANGED',
              'Meeting was removed or another recording was attached during import',
            )
          }
        },
      })
    }
    importing = false
    try {
      await generateTranscript(recording.meetingId)
    } catch {
      await update({
        state: 'post_processing',
        recordingStorageKey: storageKey,
        error:
          'Recording saved; transcription queue is temporarily unavailable. Retrying automatically.',
      })
      return
    }
    await prisma.meeting.updateMany({
      where: { id: recording.meetingId, deletedAt: null, actualEndTime: null },
      data: { actualEndTime: new Date() },
    })
    await update({ state: 'completed', error: null, recordingStorageKey: storageKey })
  } catch (error) {
    const message =
      error instanceof ExternalRecordingError
        ? error.message
        : importing
          ? 'Recording import failed; check recording service and storage connectivity'
          : 'Recording service is temporarily unavailable; retrying automatically'
    if (importing) {
      const exhausted = (recording?.importAttempts ?? 0) + 1 >= 3
      await update({ state: exhausted ? 'failed' : 'post_processing', error: message })
    } else {
      await update({ error: message })
    }
    logger.warn({ recordingId: id, importing }, 'External recording reconciliation failed')
  } finally {
    await prisma.externalMeetingRecording.updateMany({
      where: { id, leaseToken },
      data: { leaseToken: null, leaseUntil: null },
    })
  }
}

export async function reconcileExternalRecordings() {
  if (!externalRecordingEnabled()) return
  const pending: Array<{ id: string }> = await prisma.externalMeetingRecording.findMany({
    where: {
      state: { notIn: TERMINAL },
      OR: [{ leaseUntil: null }, { leaseUntil: { lt: new Date() } }],
    },
    select: { id: true },
    orderBy: { updatedAt: 'asc' },
    take: 20,
  })
  for (let offset = 0; offset < pending.length; offset += 2) {
    const results = await Promise.allSettled(
      pending.slice(offset, offset + 2).map(({ id }) => reconcileExternalRecording(id)),
    )
    if (results.some((result) => result.status === 'rejected'))
      logger.error('External recording batch reconciliation failed')
  }
}
