import { createHmac } from 'node:crypto'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const prisma = vi.hoisted(() => ({
  $transaction: vi.fn(),
  githubInstallation: {
    upsert: vi.fn(),
    updateMany: vi.fn(),
  },
  projectRepository: {
    updateMany: vi.fn(),
  },
  githubRepositoryActivity: {
    upsert: vi.fn(),
  },
}))

vi.mock('../../shared/lib/prisma', () => ({ prisma }))
vi.mock('./github.config', () => ({
  getGitHubConfig: () => ({ webhookSecret: 'webhook-secret' }),
}))

import { githubWebhookErrorStatus, handleGitHubWebhook } from './github-webhook.service'

beforeEach(() => {
  vi.clearAllMocks()
  prisma.githubInstallation.upsert.mockResolvedValue({})
  prisma.githubInstallation.updateMany.mockResolvedValue({ count: 1 })
  prisma.projectRepository.updateMany.mockResolvedValue({ count: 1 })
  prisma.githubRepositoryActivity.upsert.mockResolvedValue({})
  prisma.$transaction.mockResolvedValue([])
})

describe('GitHub signed webhooks', () => {
  it('accepts a valid signature and upserts an active installation', async () => {
    const body = Buffer.from(
      JSON.stringify({
        action: 'created',
        installation: {
          id: 42,
          account: { id: 7, login: 'acme', type: 'Organization' },
        },
      }),
    )
    await handleGitHubWebhook(body, sign(body))
    expect(prisma.githubInstallation.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { githubInstallationId: '42' },
        create: expect.objectContaining({ status: 'ACTIVE', accountLogin: 'acme' }),
      }),
    )
  })

  it('rejects invalid signatures before database work', async () => {
    const body = Buffer.from('{}')
    const error = await handleGitHubWebhook(body, `sha256=${'0'.repeat(64)}`).catch(
      (value) => value,
    )
    expect(githubWebhookErrorStatus(error)).toBe(401)
    expect(prisma.githubInstallation.upsert).not.toHaveBeenCalled()
  })

  it('keeps persistence failures retryable instead of reporting invalid signatures', () => {
    expect(githubWebhookErrorStatus(new Error('database unavailable'))).toBe(503)
  })

  it('marks removed repository mappings as access lost', async () => {
    const body = Buffer.from(
      JSON.stringify({
        action: 'removed',
        installation: { id: 42 },
        repositories_removed: [{ id: 99 }],
      }),
    )
    await handleGitHubWebhook(body, sign(body))
    expect(prisma.projectRepository.updateMany).toHaveBeenCalledWith({
      where: { githubInstallationId: '42', githubRepositoryId: { in: ['99'] } },
      data: { status: 'ACCESS_LOST' },
    })
  })

  it('records the latest branch push from a verified push webhook', async () => {
    const body = Buffer.from(
      JSON.stringify({
        ref: 'refs/heads/main',
        before: 'a'.repeat(40),
        after: 'b'.repeat(40),
        deleted: false,
        repository: { id: 99, full_name: 'acme/agencyos' },
        installation: { id: 42 },
        pusher: { name: 'sam' },
      }),
    )

    await handleGitHubWebhook(body, sign(body), {
      event: 'push',
      deliveryId: 'delivery-1',
    })

    expect(prisma.githubRepositoryActivity.upsert).toHaveBeenCalledWith({
      where: { deliveryId: 'delivery-1' },
      create: expect.objectContaining({
        githubInstallationId: '42',
        githubRepositoryId: '99',
        repositoryFullName: 'acme/agencyos',
        ref: 'refs/heads/main',
        beforeSha: 'a'.repeat(40),
        afterSha: 'b'.repeat(40),
        pusherLogin: 'sam',
        deliveryId: 'delivery-1',
      }),
      update: {},
    })
    expect(prisma.githubInstallation.upsert).not.toHaveBeenCalled()
  })

  it('uses an atomic delivery id upsert so old retries cannot rewrite push time', async () => {
    const body = Buffer.from(
      JSON.stringify({
        ref: 'refs/heads/main',
        before: 'a'.repeat(40),
        after: 'b'.repeat(40),
        repository: { id: 99, full_name: 'acme/agencyos' },
        installation: { id: 42 },
      }),
    )

    await handleGitHubWebhook(body, sign(body), {
      event: 'push',
      deliveryId: 'delivery-1',
    })

    expect(prisma.githubRepositoryActivity.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { deliveryId: 'delivery-1' },
        update: {},
      }),
    )
  })
})

function sign(body: Buffer): string {
  return `sha256=${createHmac('sha256', 'webhook-secret').update(body).digest('hex')}`
}
