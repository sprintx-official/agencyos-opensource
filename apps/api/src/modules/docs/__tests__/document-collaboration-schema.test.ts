import { describe, expect, it } from 'vitest'

import {
  createDocumentCollaborationDocument,
  documentCollaborationDocumentToHtml,
  replaceDocumentCollaborationBody,
} from '../document-collaboration-schema'

const richBody = [
  '<h2>Launch plan</h2>',
  '<p><a target="_blank" rel="noopener noreferrer nofollow" href="https://example.com">Reference</a> <mark>important</mark> <span style="color: #2563eb">blue</span></p>',
  '<ul data-type="taskList"><li data-checked="true" data-type="taskItem"><label><input type="checkbox" checked="checked"><span></span></label><div><p>Ship it</p></div></li></ul>',
  '<table><tbody><tr><th><p>Owner</p></th><td colspan="2"><p>Agency</p></td></tr></tbody></table>',
  '<div data-banner="" data-color="blue"><p>Heads up</p></div>',
  '<img src="https://cdn.example.com/preview" data-attachment-id="attachment-1" data-width="320px">',
].join('')

const normalizedRichBody = [
  '<h2>Launch plan</h2>',
  '<p><a target="_blank" rel="noopener noreferrer nofollow" href="https://example.com">Reference</a> <mark>important</mark> <span style="color: #2563eb;">blue</span></p>',
  '<ul data-type="taskList"><li data-checked="true" data-type="taskItem"><label><input type="checkbox" checked="checked"><span></span></label><div><p>Ship it</p></div></li></ul>',
  '<table><tbody><tr><th><p>Owner</p></th><td colspan="2"><p>Agency</p></td></tr></tbody></table>',
  '<div data-banner="" data-color="blue"><p>Heads up</p></div>',
  '<img src="https://cdn.example.com/preview" data-width="320px" data-attachment-id="attachment-1">',
].join('')

describe('document collaboration schema', () => {
  it('preserves slash-created toggle lists, pull quotes, references, and heading 4', () => {
    const html =
      '<h4>Small heading</h4>' +
      '<details data-toggle-list="" open=""><summary>More</summary><div data-toggle-content=""><p>Body</p></div></details>' +
      '<blockquote data-pull-quote=""><p>Quote</p></blockquote>' +
      '<p><span data-reference-kind="person" data-reference-id="user-1" data-document-reference="">Sam</span> ' +
      '<a data-reference-kind="task" data-reference-id="task-1" data-document-reference="" href="/tasks/task-1">Ship</a></p>'
    const document = createDocumentCollaborationDocument(html)
    expect(documentCollaborationDocumentToHtml(document)).toBe(html)
  })
  it('round-trips every document body node through the body Yjs fragment', () => {
    const document = createDocumentCollaborationDocument(richBody)

    expect(documentCollaborationDocumentToHtml(document)).toBe(normalizedRichBody)
  })

  it('replaces the body without creating a second fragment', () => {
    const document = createDocumentCollaborationDocument('<p>Before</p>')

    replaceDocumentCollaborationBody(document, '<p>After</p>')

    expect(documentCollaborationDocumentToHtml(document)).toBe('<p>After</p>')
    expect([...document.share.keys()]).toEqual(['body'])
  })
})
