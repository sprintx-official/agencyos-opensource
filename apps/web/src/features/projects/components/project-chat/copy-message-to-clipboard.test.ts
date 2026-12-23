import { afterEach, describe, expect, it, vi } from 'vitest'
import { toast } from 'sonner'
import { copyMessageWithFeedback } from './copy-message-to-clipboard'

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

afterEach(() => {
  vi.clearAllMocks()
  vi.unstubAllGlobals()
})

describe('copyMessageWithFeedback', () => {
  it('copies the complete message and confirms success', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { clipboard: { writeText } })

    await copyMessageWithFeedback('email@example.com password')

    expect(writeText).toHaveBeenCalledWith('email@example.com password')
    expect(toast.success).toHaveBeenCalledWith('Message copied')
  })

  it('reports clipboard failures', async () => {
    const writeText = vi.fn().mockRejectedValue(new Error('clipboard unavailable'))
    vi.stubGlobal('navigator', { clipboard: { writeText } })

    await copyMessageWithFeedback('message')

    expect(toast.error).toHaveBeenCalledWith('Could not copy message')
  })
})
