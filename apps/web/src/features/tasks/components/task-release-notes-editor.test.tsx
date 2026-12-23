// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { TaskInfo } from '@agencyos/types'

vi.mock('@/features/docs/editor', () => ({
  DocumentRichEditor: ({
    content,
    onChange,
    editable,
  }: {
    content: string
    onChange: (html: string) => void
    editable: boolean
  }) => (
    <button
      data-document-editor
      disabled={!editable}
      onClick={() => onChange('<h2>Updated release notes</h2>')}
    >
      {content}
    </button>
  ),
}))

import { TaskDetailContent } from './task-detail-content'

let root: Root
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
afterEach(() => {
  act(() => root.unmount())
  document.body.replaceChildren()
})

describe('Release notes document editor', () => {
  it.each([true, false])(
    'uses the description editor and preserves edit permission (%s)',
    (canEdit) => {
      const onFieldChange = vi.fn()
      const container = document.createElement('div')
      document.body.append(container)
      root = createRoot(container)
      act(() =>
        root.render(
          <TaskDetailContent
            task={
              {
                id: 'task-1',
                type: 'TASK',
                releaseNotes: '<p>Existing release notes</p>',
              } as TaskInfo
            }
            onFieldChange={onFieldChange}
            canEdit={canEdit}
            focusedEditor="releaseNotes"
          />,
        ),
      )
      const editor = container.querySelector<HTMLButtonElement>('[data-document-editor]')
      expect(editor).not.toBeNull()
      expect(editor?.textContent).toBe('<p>Existing release notes</p>')
      expect(editor?.disabled).toBe(!canEdit)
      act(() => editor?.click())
      if (canEdit) {
        expect(onFieldChange).toHaveBeenCalledWith('releaseNotes', '<h2>Updated release notes</h2>')
      } else {
        expect(onFieldChange).not.toHaveBeenCalled()
      }
    },
  )
})
