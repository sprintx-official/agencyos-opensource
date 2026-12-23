import { describe, expect, it } from 'vitest'

import {
  createTaskCollaborationDocument,
  replaceTaskCollaborationField,
  taskCollaborationDocumentToHtml,
} from '../task-collaboration-schema'

const input = {
  description:
    '<p>Alpha <strong>bold</strong></p><p><img src="data:image/png;base64,AA==" width="240"></p>',
  releaseNotes: '<ul><li><p>Shipped</p></li></ul>',
  stepsToReproduce: '<ol><li><p>Open the task</p></li></ol>',
  rootCause: '<blockquote><p>Stale state</p></blockquote>',
  howItIsFixed: '<p><mark>Merge updates</mark></p>',
}

describe('task collaboration schema', () => {
  it('preserves document editing blocks and colors in descriptions and history restores', () => {
    const description =
      '<h4>Scope</h4><p><span style="color: #ff0000">Red</span></p>' +
      '<div data-banner="" data-color="blue"><p>Notice</p></div>' +
      '<table><tbody><tr><td colspan="2" colwidth="120,180"><p>Cell</p></td></tr></tbody></table>' +
      '<details data-toggle-list="" open=""><summary>More</summary><div data-toggle-content=""><p>Details</p></div></details>' +
      '<blockquote data-pull-quote=""><p>Quote</p></blockquote>' +
      '<p><a data-document-reference="" data-reference-kind="task" data-reference-id="task-2" href="/tasks/task-2">Linked task</a></p>'
    const document = createTaskCollaborationDocument({ ...input, description })
    const saved = taskCollaborationDocumentToHtml(document)
    expect(saved.description).toContain('<h4>Scope</h4>')
    expect(saved.description).toContain('color: #ff0000')
    expect(saved.description).toContain('data-banner')
    expect(saved.description).toContain('colwidth="120,180"')
    expect(saved.description).toContain('data-toggle-list')
    expect(saved.description).toContain('data-pull-quote')
    expect(saved.description).toContain('data-document-reference')
    expect({ ...saved, description: input.description }).toEqual(input)
    replaceTaskCollaborationField(document, 'description', saved.description)
    expect(taskCollaborationDocumentToHtml(document)).toEqual(saved)
  })

  it('round-trips every collaborative field through one Yjs document', () => {
    const document = createTaskCollaborationDocument(input)

    expect(taskCollaborationDocumentToHtml(document)).toEqual(input)
  })

  it('replaces one fragment without changing the others', () => {
    const document = createTaskCollaborationDocument(input)

    replaceTaskCollaborationField(document, 'rootCause', '<p>Concurrent state</p>')

    expect(taskCollaborationDocumentToHtml(document)).toEqual({
      ...input,
      rootCause: '<p>Concurrent state</p>',
    })
  })
})
