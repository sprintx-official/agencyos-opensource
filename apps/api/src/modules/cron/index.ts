import { teamsConfig } from '../microsoft-teams/teams-config'
import { syncTeamsChats } from '../microsoft-teams/teams-sync'
import cron from 'node-cron'
import type { Server } from 'socket.io'
import { logger } from '../../shared/lib/logger'
import { processMeetingReminders } from './meeting-reminders'
import { processTaskDueReminders } from './task-due-reminders'
import { processBlockerDueReminders } from './blocker-due-reminders'
import { processAttendanceCheckoutReminders } from './attendance-checkout-reminders'
import { processAttendanceDayRollover } from './attendance-day-rollover'
import { reconcileAccountActivity } from './account-activity-reconcile'
import { processCalendarReminders } from './calendar-reminders'
import {
  processMeetingScheduleGeneration,
  processMeetingStartNotifications,
} from './meeting-schedules'
import { endScheduledHuddlesPastEndTime, reconcileStaleHuddles } from '../calls/calls.sweeper'
import { isCallsEnabled } from '../calls/calls.livekit-client'
import { processPendingNotificationPushes } from '../notifications/notification-push-retry'
import { cleanupReadNotifications } from '../notifications/notification-retention'
import { publishScheduledPortfolioEntries } from '../portfolio/portfolio-scheduler'
import { externalRecordingEnabled } from '../meetings/external-recording-client'
import { reconcileExternalRecordings } from '../meetings/external-recording-reconcile'

const notable = <T>(result: T, isNotable: boolean): T | undefined =>
  isNotable ? result : undefined

export function startCronJobs(io?: Server) {
  let registered = 0
  const job = (name: string, expression: string, fn: () => Promise<unknown>) => {
    registered += 1
    cron.schedule(expression, async () => {
      try {
        const result = await fn()
        if (result !== undefined) logger.info({ result }, `${name} completed`)
      } catch (err) {
        logger.error({ err }, `${name} failed`)
      }
    })
  }

  if (teamsConfig()) {
    job('Teams scheduled sync', '*/5 * * * *', async () => {
      await syncTeamsChats()
    })
  }
  if (externalRecordingEnabled()) {
    job('External meeting recording reconciliation', '*/15 * * * * *', async () => {
      await reconcileExternalRecordings()
    })
  }

  job('Meeting reminders', '* * * * *', async () => {
    await processMeetingReminders()
  })
  job('Meeting schedule generation', '*/30 * * * *', async () => {
    await processMeetingScheduleGeneration()
  })
  job('Meeting start notifications', '* * * * *', async () => {
    const result = await processMeetingStartNotifications()
    return notable(result, result.notified > 0)
  })
  job('Task due reminders', '0 * * * *', processTaskDueReminders)
  job('Blocker due reminders', '0 * * * *', processBlockerDueReminders)
  job('Attendance checkout reminders', '*/5 * * * *', async () => {
    const result = await processAttendanceCheckoutReminders()
    return notable(result, result.sent > 0)
  })
  job('Calendar reminders', '* * * * *', async () => {
    const result = await processCalendarReminders()
    return notable(result, result.notified > 0)
  })
  if (io) {
    job('Pending push notification retry', '* * * * *', async () => {
      const result = await processPendingNotificationPushes(io)
      return notable(result, result.sent > 0 || result.failed > 0 || result.noTargets > 0)
    })
  }
  job('Attendance day rollover', '5 0 * * *', async () => {
    const result = await processAttendanceDayRollover()
    return notable(result, result.updated > 0)
  })
  job('Account activity reconcile', '30 0 * * *', async () => {
    const result = await reconcileAccountActivity()
    return notable(result, result.updated > 0)
  })
  job('Read notification cleanup', '15 0 * * *', async () => {
    const result = await cleanupReadNotifications()
    return notable(result, result.deleted > 0)
  })
  job('Scheduled portfolio publishing', '* * * * *', async () => {
    const result = await publishScheduledPortfolioEntries()
    return notable(result, result.published > 0)
  })

  if (isCallsEnabled) {
    job('Huddle sweeper', '*/2 * * * *', async () => {
      await reconcileStaleHuddles()
    })
    job('Scheduled huddle end-time sweep', '* * * * *', async () => {
      await endScheduledHuddlesPastEndTime()
    })
  }

  logger.info({ jobs: registered }, 'Cron jobs registered')
}
