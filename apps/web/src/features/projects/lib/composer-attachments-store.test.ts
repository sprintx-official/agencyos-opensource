import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useComposerAttachmentsStore } from './composer-attachments-store'
import type { PendingComposerFile } from '../components/project-chat/composer-pending-files'

function pending(fileId: string, extra: Partial<PendingComposerFile> = {}): PendingComposerFile {
  return { fileId, fileName: `${fileId}.png`, fileSize: 1, mimeType: 'image/png', ...extra }
}

describe('composer attachments store', () => {
  beforeEach(() => {
    useComposerAttachmentsStore.setState({ byScope: {} })
  })

  it('keeps attachments separate per scope', () => {
    const { addFiles } = useComposerAttachmentsStore.getState()
    addFiles('a:main', [pending('one')])
    addFiles('b:main', [pending('two')])

    const { byScope } = useComposerAttachmentsStore.getState()
    expect(byScope['a:main']?.map((f) => f.fileId)).toEqual(['one'])
    expect(byScope['b:main']?.map((f) => f.fileId)).toEqual(['two'])
  })

  it('updates progress and replaces finished uploads only in their scope', () => {
    const { addFiles, setProgress, replaceFile } = useComposerAttachmentsStore.getState()
    addFiles('a:main', [pending('up', { uploading: true, progress: 0 })])
    setProgress('a:main', 'up', 40)
    expect(useComposerAttachmentsStore.getState().byScope['a:main']?.[0]?.progress).toBe(40)

    replaceFile('a:main', 'up', pending('server-id'))
    expect(useComposerAttachmentsStore.getState().byScope['a:main']).toEqual([pending('server-id')])
  })

  it('revokes local previews when a file is removed or the scope is cleared', () => {
    const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    const { addFiles, removeFile, clearScope } = useComposerAttachmentsStore.getState()
    addFiles('a:main', [
      pending('one', { localPreviewUrl: 'blob:one' }),
      pending('two', { localPreviewUrl: 'blob:two' }),
    ])

    removeFile('a:main', 'one')
    expect(revoke).toHaveBeenCalledWith('blob:one')
    expect(useComposerAttachmentsStore.getState().byScope['a:main']?.map((f) => f.fileId)).toEqual([
      'two',
    ])

    clearScope('a:main')
    expect(revoke).toHaveBeenCalledWith('blob:two')
    expect(useComposerAttachmentsStore.getState().byScope['a:main']).toBeUndefined()
    revoke.mockRestore()
  })
})
