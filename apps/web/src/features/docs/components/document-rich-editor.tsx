import { useMemo } from 'react'
import { RichEditor, type RichEditorProps } from '@/shared/components/rich-editor'
import { ResizableImage } from '@/shared/components/rich-editor-image'
import { createDocumentExtensions } from '../extensions/document-editor-extensions'
import { DocEditorSurface, type DocumentEditorAction } from './doc-editor-surface'

interface DocumentRichEditorProps extends Omit<RichEditorProps, 'extensions' | 'renderEditor'> {
  contextMenuActions?: DocumentEditorAction[]
}

export function DocumentRichEditor({
  placeholder = 'Start writing, or type / for commands...',
  contextMenuActions,
  ...props
}: DocumentRichEditorProps) {
  const collaborative = Boolean(props.collaboration)
  const extensions = useMemo(
    () =>
      createDocumentExtensions({
        placeholder,
        collaborative,
        image: ResizableImage.configure({ inline: true, allowBase64: true }),
      }),
    [placeholder, collaborative],
  )

  return (
    <RichEditor
      {...props}
      placeholder={placeholder}
      extensions={extensions}
      renderEditor={(editor) => (
        <DocEditorSurface
          editor={editor}
          editable={props.editable}
          contextMenuActions={contextMenuActions}
        />
      )}
    />
  )
}
