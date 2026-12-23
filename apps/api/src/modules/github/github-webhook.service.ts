import { createHmac, timingSafeEqual } from 'node:crypto'
import { prisma } from '../../shared/lib/prisma'
import { getGitHubConfig } from './github.config'

interface InstallationPayload {
  action: string
  installation: {
    id: number | string
    suspended_at?: string | null
    account?: {
      id: number | string
      login: string
      type: string
    }
  }
  repositories_removed?: Array<{ id: number | string }>
}

interface PushPayload {
  ref?: string
  before?: string
  after?: string
  deleted?: boolean
  repository?: {
    id?: number | string
    full_name?: string
  }
  installation?: {
    id?: number | string
  }
  pusher?: {
    name?: string
  }
}

interface GitHubWebhookMetadata {
  event: string
  deliveryId: string
}

class GitHubWebhookAuthenticationError extends Error {}

export async function handleGitHubWebhook(
  rawBody: Buffer,
  signature: string,
  metadata?: GitHubWebhookMetadata,
): Promise<void> {
  const config = getGitHubConfig()
  if (!config) throw new Error('GitHub integration is disabled')
  verifySignature(rawBody, signature, config.webhookSecret)
  if (metadata?.event === 'push') {
    await recordPushActivity(JSON.parse(rawBody.toString('utf8')) as PushPayload, metadata)
    return
  }
  const payload = JSON.parse(rawBody.toString('utf8')) as InstallationPayload
  const installationId = String(payload.installation?.id ?? '')
  if (!installationId) return
  const now = new Date()

  if (payload.action === 'created' || payload.action === 'unsuspend') {
    const account = payload.installation.account
    if (!account) return
    await prisma.githubInstallation.upsert({
      where: { githubInstallationId: installationId },
      create: {
        githubInstallationId: installationId,
        accountId: String(account.id),
        accountLogin: account.login,
        accountType: account.type,
        status: 'ACTIVE',
        lastWebhookAt: now,
      },
      update: {
        accountId: String(account.id),
        accountLogin: account.login,
        accountType: account.type,
        status: 'ACTIVE',
        lastWebhookAt: now,
      },
    })
    return
  }

  if (payload.action === 'suspend' || payload.action === 'deleted') {
    const status = payload.action === 'suspend' ? 'SUSPENDED' : 'DELETED'
    await prisma.$transaction([
      prisma.githubInstallation.updateMany({
        where: { githubInstallationId: installationId },
        data: { status, lastWebhookAt: now },
      }),
      prisma.projectRepository.updateMany({
        where: { githubInstallationId: installationId },
        data: { status: 'ACCESS_LOST' },
      }),
    ])
    return
  }

  if (payload.action === 'removed' && payload.repositories_removed?.length) {
    await prisma.$transaction([
      prisma.githubInstallation.updateMany({
        where: { githubInstallationId: installationId },
        data: { lastWebhookAt: now },
      }),
      prisma.projectRepository.updateMany({
        where: {
          githubInstallationId: installationId,
          githubRepositoryId: {
            in: payload.repositories_removed.map((repository) => String(repository.id)),
          },
        },
        data: { status: 'ACCESS_LOST' },
      }),
    ])
  }
}

async function recordPushActivity(
  payload: PushPayload,
  metadata: GitHubWebhookMetadata,
): Promise<void> {
  const githubInstallationId = String(payload.installation?.id ?? '')
  const githubRepositoryId = String(payload.repository?.id ?? '')
  const repositoryFullName = payload.repository?.full_name ?? ''
  const ref = payload.ref ?? ''
  const beforeSha = payload.before
  const afterSha = payload.after ?? ''
  if (
    !metadata.deliveryId ||
    !githubInstallationId ||
    !githubRepositoryId ||
    !repositoryFullName ||
    !ref.startsWith('refs/heads/') ||
    !/^[0-9a-f]{40}$/i.test(afterSha) ||
    payload.deleted
  ) {
    return
  }

  const pushedAt = new Date()
  await prisma.githubRepositoryActivity.upsert({
    where: { deliveryId: metadata.deliveryId },
    create: {
      githubInstallationId,
      githubRepositoryId,
      repositoryFullName,
      ref,
      beforeSha: beforeSha && /^[0-9a-f]{40}$/i.test(beforeSha) ? beforeSha : null,
      afterSha,
      pusherLogin: payload.pusher?.name ?? null,
      deliveryId: metadata.deliveryId,
      pushedAt,
    },
    update: {},
  })
}

function verifySignature(rawBody: Buffer, signature: string, secret: string) {
  if (!signature.startsWith('sha256=')) throw new GitHubWebhookAuthenticationError()
  const received = Buffer.from(signature.slice(7), 'hex')
  const expected = createHmac('sha256', secret).update(rawBody).digest()
  if (received.length !== expected.length || !timingSafeEqual(received, expected)) {
    throw new GitHubWebhookAuthenticationError()
  }
}

export function githubWebhookErrorStatus(error: unknown): 401 | 503 {
  return error instanceof GitHubWebhookAuthenticationError ? 401 : 503
}
