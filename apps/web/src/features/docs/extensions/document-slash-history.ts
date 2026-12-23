import type { ChainedCommands, Editor } from '@tiptap/core'
import { closeHistory } from '@tiptap/pm/history'
import { yUndoPluginKey } from '@tiptap/y-tiptap'

export function runDocumentSlashChain(editor: Editor, chain: ChainedCommands) {
  const undoManager = yUndoPluginKey.getState(editor.state)?.undoManager
  undoManager?.stopCapturing()
  const result = chain
    .command(({ tr }) => {
      closeHistory(tr)
      return true
    })
    .run()
  undoManager?.stopCapturing()
  if (result) editor.commands.focus()
  return result
}
