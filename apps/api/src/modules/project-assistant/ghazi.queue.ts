import type PgBoss from 'pg-boss'
import { logger } from '../../shared/lib/logger'
import { getBoss } from '../file-intelligence/queue'

const GHAZI_QUEUE = 'ghazi.reply'

export interface GhaziJobData {
  conversationId: string
  projectId: string
  triggerMessageId: string
  content: string
  mode?: 'mention' | 'factcheck'
  targetMessageId?: string
  triggeredById?: string
}

export function isGhaziEnabled(): boolean {
  return process.env.GHAZI_ENABLED === 'true'
}

export async function enqueueGhaziReply(data: GhaziJobData): Promise<string | null> {
  if (!isGhaziEnabled()) return null
  const boss = await getBoss()
  return boss.send(GHAZI_QUEUE, data, {
    retryLimit: 1,
    singletonKey: `${data.conversationId}:${data.triggerMessageId}`,
  })
}

export async function registerGhaziWorker(
  handler: (job: PgBoss.Job<GhaziJobData>) => Promise<void>,
): Promise<void> {
  const boss = await getBoss()
  await boss.createQueue(GHAZI_QUEUE)
  await boss.work<GhaziJobData>(GHAZI_QUEUE, { batchSize: 1 }, async (jobs) => {
    for (const job of jobs) await handler(job)
  })
  logger.info({ queue: GHAZI_QUEUE, concurrency: 1 }, 'ghazi worker registered')
}
