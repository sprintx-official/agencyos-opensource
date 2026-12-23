import { beforeEach, describe, expect, it, vi } from 'vitest'
import { deleteStorageObject } from './storage'
import { getIO } from '../socket/index'
import { broadcastConversationUpdated } from '../socket/conversation-broadcast'
import { deleteStoredAvatar, isAllowedImage, notifyConversationChanged } from './avatar-upload'

vi.mock('./storage', () => ({ deleteStorageObject: vi.fn(), uploadFile: vi.fn() }))
vi.mock('../socket/index', () => ({ getIO: vi.fn() }))
vi.mock('../socket/conversation-broadcast', () => ({ broadcastConversationUpdated: vi.fn() }))

const bytes = (...values: number[]) => Buffer.from([...values, 0, 0, 0, 0, 0, 0, 0, 0])
const ascii = (text: string) => Buffer.from(text, 'ascii')

const CONVERSATION = {
  id: 'channel-1',
  type: 'CHANNEL' as const,
  projectId: null,
  accountId: null,
  deletedAt: null,
}

describe('isAllowedImage', () => {
  it('accepts JPEG, PNG and WebP signatures', () => {
    expect(isAllowedImage(bytes(0xff, 0xd8, 0xff))).toBe(true)
    expect(isAllowedImage(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))).toBe(true)
    expect(isAllowedImage(ascii('RIFF\0\0\0\0WEBPVP8 '))).toBe(true)
  })

  it('rejects GIF and PDF content even when renamed', () => {
    expect(isAllowedImage(ascii('GIF89a\0\0\0\0\0\0'))).toBe(false)
    expect(isAllowedImage(ascii('%PDF-1.7\0\0\0\0'))).toBe(false)
  })
})

describe('deleteStoredAvatar', () => {
  beforeEach(() => vi.resetAllMocks())

  it('skips empty values and external URLs', async () => {
    await deleteStoredAvatar(null)
    await deleteStoredAvatar(undefined)
    await deleteStoredAvatar('https://cdn.example.com/a.png')
    expect(deleteStorageObject).not.toHaveBeenCalled()
  })

  it('deletes a stored key once', async () => {
    await deleteStoredAvatar('avatars/a.png')
    expect(deleteStorageObject).toHaveBeenCalledTimes(1)
    expect(deleteStorageObject).toHaveBeenCalledWith('avatars/a.png')
  })

  it('does not throw when the storage delete fails', async () => {
    vi.mocked(deleteStorageObject).mockRejectedValue(new Error('gone'))
    await expect(deleteStoredAvatar('avatars/a.png')).resolves.toBeUndefined()
  })
})

describe('notifyConversationChanged', () => {
  beforeEach(() => vi.resetAllMocks())

  it('emits the existing conversation update to viewers', () => {
    const io = { to: vi.fn() }
    vi.mocked(getIO).mockReturnValue(io as never)
    notifyConversationChanged(CONVERSATION)
    expect(broadcastConversationUpdated).toHaveBeenCalledWith(io, CONVERSATION, expect.any(Date))
  })

  it('does not throw when sockets are not running', () => {
    vi.mocked(getIO).mockImplementation(() => {
      throw new Error('Socket.io not initialized')
    })
    expect(() => notifyConversationChanged(CONVERSATION)).not.toThrow()
    expect(broadcastConversationUpdated).not.toHaveBeenCalled()
  })
})
