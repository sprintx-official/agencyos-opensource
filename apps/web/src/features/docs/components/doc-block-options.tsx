import type { Editor } from '@tiptap/react'
import { DOCUMENT_COMMANDS, runDocumentBlockCommand } from '../extensions/document-slash-commands'
import { docMenuItemClass } from './doc-menu'

export function DocBlockOptions({ editor, onSelect }: { editor: Editor; onSelect: () => void }) {
  return (
    <>
      <div className="px-2 py-1.5 text-[9px] font-medium uppercase tracking-wide text-muted">
        Turn into
      </div>
      {DOCUMENT_COMMANDS.filter((command) => command.group === 'Text').map(
        ({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="menuitem"
            className={docMenuItemClass}
            onClick={() => {
              if (runDocumentBlockCommand(editor, id)) onSelect()
            }}
          >
            <Icon size={12} aria-hidden="true" />
            {label}
          </button>
        ),
      )}
    </>
  )
}
