import { logger } from '../../shared/lib/logger'
import { isAnthropicConfigured } from '../../shared/lib/anthropic'
import { isGhaziEnabled, registerGhaziWorker } from './ghazi.queue'
import { runGhaziReply } from './ghazi.service'

export async function startGhaziWorker(): Promise<void> {
  if (!isGhaziEnabled()) {
    logger.info('ghazi worker disabled (GHAZI_ENABLED not true)')
    return
  }
  if (!isAnthropicConfigured()) {
    logger.warn('ghazi worker disabled (ANTHROPIC_API_KEY not set)')
    return
  }
  await registerGhaziWorker((job) => runGhaziReply(job.data))
}
