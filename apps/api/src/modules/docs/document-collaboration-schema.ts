import { generateHTML, generateJSON } from '@tiptap/html/server'
import { TiptapTransformer } from '@hocuspocus/transformer'
import * as Y from 'yjs'
import { createDocumentEditorExtensions } from './document-editor-extensions'

const DOCUMENT_COLLABORATION_FIELD = 'body'

const DOCUMENT_EDITOR_EXTENSIONS = createDocumentEditorExtensions()

function documentFromHtml(html: string): Y.Doc {
  return TiptapTransformer.toYdoc(
    generateJSON(html, DOCUMENT_EDITOR_EXTENSIONS),
    DOCUMENT_COLLABORATION_FIELD,
    DOCUMENT_EDITOR_EXTENSIONS,
  )
}

export function createDocumentCollaborationDocument(html: string): Y.Doc {
  return documentFromHtml(html)
}

export function documentCollaborationDocumentToHtml(document: Y.Doc): string {
  return generateHTML(
    TiptapTransformer.fromYdoc(document, DOCUMENT_COLLABORATION_FIELD),
    DOCUMENT_EDITOR_EXTENSIONS,
  )
    .replaceAll(' xmlns="http://www.w3.org/1999/xhtml"', '')
    .replace(
      /<(area|base|br|col|embed|hr|img|input|link|meta|param|source|track|wbr)([^>]*) \/>/g,
      '<$1$2>',
    )
}

export function normalizeDocumentCollaborationHtml(html: string): string {
  return documentCollaborationDocumentToHtml(documentFromHtml(html))
}

export function replaceDocumentCollaborationBody(document: Y.Doc, html: string): void {
  const source = documentFromHtml(html).getXmlFragment(DOCUMENT_COLLABORATION_FIELD)
  const target = document.getXmlFragment(DOCUMENT_COLLABORATION_FIELD)

  document.transact(() => {
    target.delete(0, target.length)
    target.insert(
      0,
      source
        .toArray()
        .filter((node): node is Y.XmlElement | Y.XmlText =>
          [Y.XmlElement, Y.XmlText].some((type) => node instanceof type),
        )
        .map((node) => node.clone()),
    )
  })
}
