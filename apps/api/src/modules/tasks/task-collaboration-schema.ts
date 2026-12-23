import type { Extensions } from '@tiptap/core'
import Highlight from '@tiptap/extension-highlight'
import Image from '@tiptap/extension-image'
import Link from '@tiptap/extension-link'
import TaskItem from '@tiptap/extension-task-item'
import TaskList from '@tiptap/extension-task-list'
import { generateHTML, generateJSON } from '@tiptap/html/server'
import StarterKit from '@tiptap/starter-kit'
import { TiptapTransformer } from '@hocuspocus/transformer'
import * as Y from 'yjs'
import { createDocumentEditorExtensions } from '../docs/document-editor-extensions'

export const TASK_COLLABORATION_FIELDS = [
  'description',
  'releaseNotes',
  'stepsToReproduce',
  'rootCause',
  'howItIsFixed',
] as const

export type TaskCollaborationField = (typeof TASK_COLLABORATION_FIELDS)[number]
export type TaskCollaborationHtml = Record<TaskCollaborationField, string>

const ServerImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      width: {
        default: null,
        parseHTML: (element) => {
          const width = element.getAttribute('width')
          return width ? Number.parseInt(width, 10) : null
        },
        renderHTML: (attributes) => (attributes.width ? { width: String(attributes.width) } : {}),
      },
    }
  },
})

const TASK_EDITOR_EXTENSIONS: Extensions = [
  StarterKit.configure({ link: false }),
  Link.configure({ openOnClick: false }),
  Highlight,
  TaskList,
  TaskItem.configure({ nested: true }),
  ServerImage.configure({ inline: true, allowBase64: true }),
]

const TASK_DESCRIPTION_EXTENSIONS = createDocumentEditorExtensions(
  ServerImage.configure({ inline: true, allowBase64: true }),
)

function extensionsForField(field: TaskCollaborationField): Extensions {
  return field === 'description' ? TASK_DESCRIPTION_EXTENSIONS : TASK_EDITOR_EXTENSIONS
}

function documentForField(field: TaskCollaborationField, html: string): Y.Doc {
  return TiptapTransformer.toYdoc(
    generateJSON(html, extensionsForField(field)),
    field,
    extensionsForField(field),
  )
}

function generateBrowserCompatibleHtml(document: Y.Doc, field: TaskCollaborationField): string {
  return generateHTML(TiptapTransformer.fromYdoc(document, field), extensionsForField(field))
    .replaceAll(' xmlns="http://www.w3.org/1999/xhtml"', '')
    .replace(
      /<(area|base|br|col|embed|hr|img|input|link|meta|param|source|track|wbr)([^>]*) \/>/g,
      '<$1$2>',
    )
}

export function normalizeTaskCollaborationFieldHtml(
  field: TaskCollaborationField,
  html: string,
): string {
  return generateBrowserCompatibleHtml(documentForField(field, html), field)
}

export function createTaskCollaborationDocument(input: TaskCollaborationHtml): Y.Doc {
  const document = new Y.Doc()

  for (const field of TASK_COLLABORATION_FIELDS) {
    Y.applyUpdate(document, Y.encodeStateAsUpdate(documentForField(field, input[field])))
  }

  return document
}

export function taskCollaborationDocumentToHtml(document: Y.Doc): TaskCollaborationHtml {
  return Object.fromEntries(
    TASK_COLLABORATION_FIELDS.map((field) => [
      field,
      taskCollaborationFieldToHtml(document, field),
    ]),
  ) as TaskCollaborationHtml
}

export function taskCollaborationFieldToHtml(
  document: Y.Doc,
  field: TaskCollaborationField,
): string {
  return generateBrowserCompatibleHtml(document, field)
}

export function replaceTaskCollaborationField(
  document: Y.Doc,
  field: TaskCollaborationField,
  html: string,
): void {
  const source = documentForField(field, html).getXmlFragment(field)
  const target = document.getXmlFragment(field)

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
