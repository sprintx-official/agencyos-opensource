import { describe, expect, it, vi } from 'vitest'

const enqueueGhaziReply = vi.hoisted(() => vi.fn().mockResolvedValue('job-1'))
vi.mock('./ghazi.queue', () => ({
  enqueueGhaziReply,
  isGhaziEnabled: () => true,
}))

import { buildGhaziPrompt } from './ghazi.service'
import { ghaziReplyFailureText, sourceValidationFailureText } from './ghazi-source-validation'
import { maybeTriggerGhazi } from './ghazi.trigger'
import { GHAZI_USER_ID } from './ghazi.constants'
import { repositoryPlanningFailurePlan } from '../github/repository-context-plan'

describe('Ghazi repository context', () => {
  it('carries the triggering project member into queued source questions', async () => {
    const emit = vi.fn()
    const io = { to: () => ({ emit }) } as never
    maybeTriggerGhazi({
      io,
      conversation: { id: 'conversation-1', type: 'PROJECT_CHAT', projectId: 'project-1' },
      mentionUserIds: [GHAZI_USER_ID],
      triggerMessageId: 'message-1',
      content: 'Check the implementation on feature/auth',
      triggeredById: 'member-1',
    })
    await vi.waitFor(() =>
      expect(enqueueGhaziReply).toHaveBeenCalledWith(
        expect.objectContaining({
          projectId: 'project-1',
          content: 'Check the implementation on feature/auth',
          triggeredById: 'member-1',
        }),
      ),
    )
  })

  it('keeps the finance firewall and adds repository evidence rules', () => {
    const prompt = buildGhaziPrompt({ projectId: 'project-1', recentMessages: [] })
    expect(prompt).toContain('NEVER state or imply dollar amounts')
    expect(prompt).toContain('repository/ref/SHA/path/line')
    expect(prompt).toContain('never attach source')
  })

  it('returns a deterministic source-validation failure without unverified issue claims', () => {
    expect(
      sourceValidationFailureText('source', {
        code: 'MCP_TRANSIENT',
        message: 'get_project_summary cancelled',
      }),
    ).toBe(
      'Code validation could not run because AgencyOS data tools remained unavailable after retrying. No issues were classified as resolved or unresolved.',
    )
    expect(
      sourceValidationFailureText('metadata', {
        code: 'MCP_TRANSIENT',
        message: 'get_project_summary cancelled',
      }),
    ).toBeNull()
    expect(
      sourceValidationFailureText('source', {
        code: 'AGENT_FAILED',
        message: 'agent run failed',
      }),
    ).toBe(
      'Code validation could not complete safely. No issues were classified as resolved or unresolved.',
    )
  })

  it('returns a bounded public fallback for terminal metadata failures', () => {
    expect(
      ghaziReplyFailureText('metadata', {
        code: 'MCP_TRANSIENT',
        message: 'connection failed with private infrastructure details',
      }),
    ).toBe(
      "I couldn't finish that request because project data is temporarily unavailable. Please try again.",
    )
    expect(
      ghaziReplyFailureText('metadata', {
        code: 'AGENT_FAILED',
        message: 'raw internal failure with private infrastructure details',
      }),
    ).toBe("I couldn't finish that request right now. Please try again.")
    expect(
      ghaziReplyFailureText('source', {
        code: 'MCP_FAILED',
        message: 'raw internal failure',
      }),
    ).toBe(
      'Code validation could not run because an AgencyOS data tool failed. No issues were classified as resolved or unresolved.',
    )
  })

  it('does not infer source authorization when repository planning fails', () => {
    expect(
      repositoryPlanningFailurePlan({
        projectIds: ['project-1'],
        prompt: 'Validate which code issues are still unresolved',
        actorUserId: 'member-1',
        agent: 'GHAZI',
      }),
    ).toEqual(
      expect.objectContaining({
        mode: 'none',
        toolSelection: {
          projectIds: ['project-1'],
          userRequest: 'Validate which code issues are still unresolved',
        },
        requests: [],
        failures: [{ code: 'REPOSITORY_PLANNING_FAILED' }],
      }),
    )
  })
})
