import { logger } from './logger'

// Requests are coalesced (trailing timer, capped by WEBSITE_DEPLOY_HOOK_MAX_WAIT_MS); failures are logged and swallowed; no-op when the hook URL is unset

const REQUEST_TIMEOUT_MS = 5_000
const DEFAULT_DEBOUNCE_MS = 60_000
const DEFAULT_MAX_WAIT_MS = 300_000

function hookUrl(): string {
  return process.env.WEBSITE_DEPLOY_HOOK_URL?.trim() ?? ''
}

function readMs(name: string, fallback: number): number {
  const parsed = Number(process.env[name])
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback
}

let timer: ReturnType<typeof setTimeout> | null = null
let firstRequestAt = 0
const pendingReasons = new Set<string>()

async function postDeployHook(reasons: string[]): Promise<void> {
  const url = hookUrl()
  if (!url) return

  const controller = new AbortController()
  const abort = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
  try {
    const response = await fetch(url, {
      method: 'POST',
      body: '',
      signal: controller.signal,
    })
    if (!response.ok) {
      logger.error(
        { status: response.status, reasons },
        'Website rebuild hook rejected the request',
      )
      return
    }
    logger.info({ reasons }, 'Website rebuild triggered')
  } catch (err: unknown) {
    logger.error({ err, reasons }, 'Website rebuild hook failed')
  } finally {
    clearTimeout(abort)
  }
}

function flush(): void {
  timer = null
  firstRequestAt = 0
  const reasons = [...pendingReasons]
  pendingReasons.clear()
  if (reasons.length === 0) return
  void postDeployHook(reasons)
}

export function requestWebsiteRebuild(reason: string): void {
  if (!hookUrl()) return

  pendingReasons.add(reason)

  const now = Date.now()
  if (firstRequestAt === 0) firstRequestAt = now

  const remainingBudget =
    readMs('WEBSITE_DEPLOY_HOOK_MAX_WAIT_MS', DEFAULT_MAX_WAIT_MS) - (now - firstRequestAt)
  const delay = Math.max(
    0,
    Math.min(readMs('WEBSITE_DEPLOY_HOOK_DEBOUNCE_MS', DEFAULT_DEBOUNCE_MS), remainingBudget),
  )

  if (timer) clearTimeout(timer)
  timer = setTimeout(flush, delay)
  timer.unref?.()
}

export function resetWebsiteRebuildState(): void {
  if (timer) clearTimeout(timer)
  timer = null
  firstRequestAt = 0
  pendingReasons.clear()
}
