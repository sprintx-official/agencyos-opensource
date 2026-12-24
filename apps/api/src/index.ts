import './load-env'
import './shared/lib/bigint-json'

const REQUIRED_ENV = [
  'DATABASE_URL',
  'JWT_SECRET',
  'JWT_REFRESH_SECRET',
  'FRONTEND_URL',
  'R2_ACCOUNT_ID',
  'R2_ACCESS_KEY_ID',
  'R2_SECRET_ACCESS_KEY',
  'R2_BUCKET_NAME',
  'R2_ENDPOINT',
  'SMTP_HOST',
  'SMTP_USER',
  'SMTP_PASS',
  'SMTP_FROM',
]
const missing = REQUIRED_ENV.filter((k) => !process.env[k])
if (missing.length > 0) {
  process.stderr.write(`Missing required env vars: ${missing.join(', ')}\n`)
  process.exit(1)
}

import { createServer } from 'http'
import express, { Request } from 'express'
import cors from 'cors'
import cookieParser from 'cookie-parser'
import { logger } from './shared/lib/logger'
import { publicFilesRouter } from './modules/files/files.public.router'
import { publicDocsRouter } from './modules/docs/docs.public.router'
import { errorHandler } from './shared/middleware/error-handler'
import { authRouter } from './modules/auth/auth.router'
import { userRouter } from './modules/users/users.router'
import { microsoftTeamsRouter } from './modules/microsoft-teams/teams.router'
import { accountRouter } from './modules/accounts/accounts.router'
import { attendanceRouter } from './modules/attendance/attendance.router'
import { shiftRouter } from './modules/attendance/shift.router'
import { leavesRouter } from './modules/leaves/leaves.router'
import { assetsRouter } from './modules/assets/assets.router'
import { hiringRouter } from './modules/hiring/hiring.router'
import { projectRouter } from './modules/projects/projects.router'
import { importRouter } from './modules/import/import.router'
import { meetingRouter } from './modules/meetings/meetings.router'
import { uploadRouter } from './modules/uploads/uploads.router'
import { calendarRouter } from './modules/calendar/calendar.router'
import { fileRouter, projectFilesRouter } from './modules/files/files.router'
import { taskRouter } from './modules/tasks/tasks.router'
import { portfolioRouter } from './modules/portfolio/portfolio.router'
import { publicPortfolioRouter } from './modules/portfolio/public-portfolio.router'
import { blockersRouter } from './modules/blockers/blockers.router'
import { teamsRouter } from './modules/teams/teams.router'
import { docRouter } from './modules/docs/docs.router'
import { activityRouter } from './modules/activity/activity.router'
import { dashboardRouter } from './modules/dashboard/dashboard.router'
import { teamLeadDashboardRouter } from './modules/team-lead-dashboard/team-lead-dashboard.router'
import { fiverrDashboardRouter } from './modules/fiverr-dashboard/fiverr-dashboard.router'
import { credentialsRouter } from './modules/credentials/credentials.router'
import { vaultRouter } from './modules/vault/vault.router'
import { projectChatRouter } from './modules/project-chat/project-chat.router'
import { notificationRouter } from './modules/notifications/notifications.router'
import { salesChannelRouter } from './modules/sales-channels/sales-channels.router'
import { employeesRouter } from './modules/employees/employees.router'
import { channelsRouter } from './modules/channels/channels.router'
import { conversationSettingsRouter } from './modules/conversation-settings/conversation-settings.router'
import { conversationMediaRouter } from './modules/conversation-media/conversation-media.router'
import { chatDeltaRouter } from './modules/chat-sync/delta.router'
import { chatCursorsRouter } from './modules/chat-cursors/chat-cursors.router'
import dmsRouter from './modules/dms/dms.router'
import { clientChatRouter } from './modules/client-chat/client-chat.router'
import { searchRouter } from './modules/search/search.router'
import { opportunityRouter } from './modules/opportunities/opportunities.router'
import { deliverableRouter } from './modules/deliverables/deliverables.router'
import { deliverablesListRouter } from './modules/deliverables/deliverables-list.router'
import { hoursSheetRouter } from './modules/hours-sheet/hours-sheet.router'
import { workStatusRouter } from './modules/work-status/work-status.router'
import { peopleOverviewRouter } from './modules/people-overview/people-overview.router'
import { trashRouter } from './modules/trash/trash.router'
import { docAccessRequestsRouter } from './modules/doc-access-requests/doc-access-requests.router'
import { patRouter } from './modules/personal-access-tokens/pat.router'
import { pinnedConversationsRouter } from './modules/pinned-conversations/pinned-conversations.router'
import { presenceRouter } from './modules/presence/presence.router'
import { gifSearchRouter } from './modules/gif-search/gif-search.router'
import { stickerSearchRouter } from './modules/sticker-search/sticker-search.router'
import { userViewPreferencesRouter } from './modules/user-view-preferences/user-view-preferences.router'
import { mcpRouter } from './modules/mcp/mcp.router'
import { financeFeedRouter } from './modules/finance-feed/finance-feed.router'
import { computerOrdersRouter } from './modules/computer-orders/computer-orders.router'
import { fileIntelligenceRouter } from './modules/file-intelligence/extractions.router'
import { callsRouter } from './modules/calls/calls.router'
import { isExtractorConfigured, startWorkers } from './modules/file-intelligence/worker'
import { stopBoss } from './modules/file-intelligence/queue'
import { prisma } from './shared/lib/prisma'
import { startMeetingTranscriptWorker } from './modules/meetings/transcript.worker'
import { startResumeExtractionWorker } from './modules/hiring/hiring-resume-extraction.worker'
import { oauthRouter } from './modules/mcp-oauth/oauth.router'
import { consentRouter } from './modules/mcp-oauth/oauth.consent.router'
import { githubConnectionsRouter } from './modules/github/github-connections.router'
import { githubWebhookRouter } from './modules/github/github-webhook.router'
import { projectRepositoriesRouter } from './modules/github/project-repositories.router'
import { startGhaziWorker } from './modules/project-assistant/ghazi.worker'
import { startResumeFillWorker } from './modules/hiring/hiring-resume-fill.worker'
import { startImportParseWorker } from './modules/import/import.parse.worker'
import { isAnthropicConfigured } from './shared/lib/anthropic'
import { startCronJobs } from './modules/cron'
import { policyRouter } from './modules/policy/policy.router'
import { startPolicyRefresh } from './shared/lib/policy'
import { startAccessRefresh } from './shared/access/access-state'
import { accessRolesRouter } from './modules/access-roles/access-roles.router'
import { initSocket } from './shared/socket'
import {
  destroyTaskCollaboration,
  initTaskCollaboration,
} from './modules/tasks/task-collaboration-server'

const app = express()
const PORT = process.env.PORT || 4000

app.set('trust proxy', 1)

// Bearer-auth MCP/OAuth paths are called from arbitrary origins, so they get open CORS; everything else is limited to FRONTEND_URL.
const MCP_OPEN_PATHS_RE =
  /^\/(api\/v1\/mcp|oauth\/|register$|register\/|authorize$|authorize\/|token$|token\/|revoke$|revoke\/|\.well-known\/oauth-(protected-resource|authorization-server))/
app.use((req, res, next) => {
  if (MCP_OPEN_PATHS_RE.test(req.path)) {
    return cors({ origin: true, credentials: false })(req, res, next)
  }
  return cors({
    origin: (origin, cb) => {
      if (!process.env.FRONTEND_URL) return cb(new Error('FRONTEND_URL not set'))
      if (!origin) return cb(null, true)
      if (origin === process.env.FRONTEND_URL) return cb(null, true)
      return cb(null, false)
    },
    credentials: true,
  })(req, res, next)
})
app.use(
  express.json({
    limit: '10mb',
    verify: (req, _res, buf) => {
      const originalUrl = ((req as Request).originalUrl ?? req.url ?? '').split('?')[0]
      if (
        originalUrl !== '/api/v1/calls/webhooks/livekit' &&
        originalUrl !== '/api/v1/webhooks/github'
      )
        return
      ;(req as Request & { rawBody?: Buffer }).rawBody = Buffer.from(buf)
    },
  }),
)
app.use(cookieParser())

app.get('/api/v1/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() })
})

app.use('/api/v1/public/docs', publicDocsRouter)
app.use('/api/v1/public/files', publicFilesRouter)

app.use('/api/v1/auth', authRouter)
app.use('/api/v1/users', userRouter)
app.use('/api/v1/accounts', accountRouter)
app.use('/api/v1/microsoft-teams', microsoftTeamsRouter)
app.use('/api/v1/projects/:projectId/repositories', projectRepositoriesRouter)
app.use('/api/v1/projects', projectRouter)
app.use('/api/v1/import', importRouter)
app.use('/api/v1/meetings', meetingRouter)
app.use('/api/v1/uploads', uploadRouter)
app.use('/api/v1/calendar', calendarRouter)
app.use('/api/v1/files', fileRouter)
app.use('/api/v1/file-intelligence', fileIntelligenceRouter)
app.use('/api/v1/tasks', taskRouter)
app.use('/api/v1/portfolio', portfolioRouter)
app.use('/api/v1/public/portfolio', publicPortfolioRouter)
app.use('/api/v1/blockers', blockersRouter)
app.use('/api/v1/teams', teamsRouter)
app.use('/api/v1/docs', docRouter)
app.use('/api/v1/activity', activityRouter)
app.use('/api/v1/dashboard', dashboardRouter)
app.use('/api/v1/team-lead-dashboard', teamLeadDashboardRouter)
app.use('/api/v1/fiverr-dashboard', fiverrDashboardRouter)
app.use('/api/v1/credentials', credentialsRouter)
app.use('/api/v1/vault', vaultRouter)
app.use('/api/v1/projects/:id/chat', projectChatRouter)
app.use('/api/v1/notifications', notificationRouter)
app.use('/api/v1/sales-channels', salesChannelRouter)
app.use('/api/v1/employees', employeesRouter)
app.use('/api/v1/channels', channelsRouter)
app.use('/api/v1/conversation-settings', conversationSettingsRouter)
app.use('/api/v1/conversations', conversationMediaRouter)
app.use('/api/v1/conversations', chatDeltaRouter)
app.use('/api/v1/conversations', chatCursorsRouter)
app.use('/api/v1/dms', dmsRouter)
app.use('/api/v1/client-chat', clientChatRouter)
app.use('/api/v1/search', searchRouter)
app.use('/api/v1/opportunities', opportunityRouter)
app.use('/api/v1/projects', deliverableRouter)
app.use('/api/v1/deliverables', deliverablesListRouter)
app.use('/api/v1/projects', projectFilesRouter)
app.use('/api/v1/hours-sheet', hoursSheetRouter)
app.use('/api/v1/work-status', workStatusRouter)
app.use('/api/v1/people-overview', peopleOverviewRouter)
app.use('/api/v1/attendance', attendanceRouter)
app.use('/api/v1/shifts', shiftRouter)
app.use('/api/v1/leaves', leavesRouter)
app.use('/api/v1/policy', policyRouter)
app.use('/api/v1/access-roles', accessRolesRouter)
app.use('/api/v1/assets', assetsRouter)
app.use('/api/v1/hiring', hiringRouter)
app.use('/api/v1/trash', trashRouter)
app.use('/api/v1/github', githubConnectionsRouter)
app.use('/api/v1/webhooks/github', githubWebhookRouter)
// Mounted before the broad /api/v1 router, whose JWT authenticate would 401 PAT requests
app.use('/api/v1/mcp', mcpRouter)
app.use('/api/v1/finance-feed', financeFeedRouter)
app.use('/api/v1/computer-orders', computerOrdersRouter)
// At root so the SDK can advertise /.well-known/oauth-* and DCR/authorize/token skip JWT auth
app.use('/', oauthRouter)
app.use('/api/v1/oauth/consent', consentRouter)
// Mounted before the broad /api/v1 router, whose JWT authenticate would 401 the LiveKit webhook
app.use('/api/v1/calls', callsRouter)
app.use('/api/v1', docAccessRequestsRouter)
app.use('/api/v1/personal-access-tokens', patRouter)
app.use('/api/v1/pinned-conversations', pinnedConversationsRouter)
app.use('/api/v1/presence', presenceRouter)
app.use('/api/v1/gifs', gifSearchRouter)
app.use('/api/v1/stickers', stickerSearchRouter)
app.use('/api/v1/user-view-preferences', userViewPreferencesRouter)
function startWorker(name: string, enabled: boolean, start: () => Promise<void>, fatal = false) {
  if (!enabled) {
    logger.info(`${name} disabled (env not configured)`)
    return
  }
  start().catch((err) => {
    logger.error({ err }, `failed to start ${name}`)
    if (fatal) process.exit(1)
  })
}

const extractorReady = isExtractorConfigured()
startWorker('extraction workers', extractorReady, startWorkers, true)
startWorker('meeting transcript worker', extractorReady, startMeetingTranscriptWorker)
startWorker('candidate CV extraction worker', extractorReady, startResumeExtractionWorker)
startWorker('AI workers', isAnthropicConfigured(), async () => {
  await startResumeFillWorker()
  await startImportParseWorker()
  await startGhaziWorker()
})

app.use(errorHandler)

const httpServer = createServer(app)
const io = initSocket(httpServer)
if (
  process.env.COLLABORATION_ENABLED === 'true' ||
  process.env.TASK_COLLABORATION_ENABLED === 'true'
) {
  initTaskCollaboration(httpServer)
}
// Company rules and account access are read from memory, so they load before the first request or cron tick.
Promise.all([startPolicyRefresh(), startAccessRefresh()])
  .then(() => {
    startCronJobs(io)
    httpServer.listen(PORT, () => {
      logger.info(`API server running on port ${PORT}`)
    })
  })
  .catch((err) => {
    logger.error({ err }, 'failed to load company rules or account access')
    process.exit(1)
  })

const SHUTDOWN_TIMEOUT_MS = 15_000

const shutdown = async () => {
  setTimeout(() => process.exit(1), SHUTDOWN_TIMEOUT_MS).unref()
  const steps: Array<[string, () => Promise<unknown>]> = [
    ['http server', () => new Promise<void>((resolve) => void io.close(() => resolve()))],
    ['task collaboration', destroyTaskCollaboration],
    ['pg-boss', stopBoss],
    ['prisma', () => prisma.$disconnect()],
  ]
  for (const [name, close] of steps) {
    try {
      await close()
    } catch (err) {
      logger.error({ err }, `${name} shutdown failed`)
    }
  }
  process.exit(0)
}
process.once('SIGTERM', () => void shutdown())
process.once('SIGINT', () => void shutdown())

export default app
