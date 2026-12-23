import type { JSONContent } from '@tiptap/react'
import { describe, expect, it } from 'vitest'
import { deserializeContent } from './deserialize'
import { serializeEditor } from './serialize'

const richDocument: JSONContent = {
  type: 'doc',
  content: [
    {
      type: 'heading',
      attrs: { level: 2 },
      content: [{ type: 'text', text: 'Client issues' }],
    },
    {
      type: 'paragraph',
      content: [
        { type: 'text', text: 'Review ' },
        {
          type: 'text',
          text: 'the evidence',
          marks: [{ type: 'link', attrs: { href: 'https://example.com/evidence' } }],
        },
        { type: 'text', text: ' first.' },
      ],
    },
    {
      type: 'bulletList',
      content: [
        {
          type: 'listItem',
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'text', text: 'Customer login', marks: [{ type: 'bold' }] }],
            },
            {
              type: 'orderedList',
              attrs: { start: 1 },
              content: [
                {
                  type: 'listItem',
                  content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Reproduce' }] }],
                },
                {
                  type: 'listItem',
                  content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Check logs' }] }],
                },
              ],
            },
          ],
        },
        {
          type: 'listItem',
          content: [
            { type: 'paragraph', content: [{ type: 'text', text: 'Payment status' }] },
            { type: 'paragraph', content: [{ type: 'text', text: 'Verify the webhook.' }] },
          ],
        },
      ],
    },
    {
      type: 'heading',
      attrs: { level: 3 },
      content: [{ type: 'text', text: 'Follow-up' }],
    },
    {
      type: 'blockquote',
      content: [
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'Treat ' },
            { type: 'text', text: '500', marks: [{ type: 'code' }] },
            { type: 'text', text: ' as blocking.' },
          ],
        },
      ],
    },
    {
      type: 'codeBlock',
      content: [{ type: 'text', text: 'GET /api/onboarding\n500' }],
    },
  ],
}

const markdown = `## Client issues

Review [the evidence](https://example.com/evidence) first.

- **Customer login**
    1. Reproduce
    2. Check logs
- Payment status

    Verify the webhook.

### Follow-up

> Treat \`500\` as blocking.

\`\`\`
GET /api/onboarding
500
\`\`\``

describe('rich chat formatting round-trip', () => {
  it('serializes supported TipTap formatting to canonical Markdown', () => {
    expect(serializeEditor(richDocument).content).toBe(markdown)
  })

  it('deserializes rich Markdown and preserves its canonical form', () => {
    const parsed = deserializeContent(markdown)

    expect(parsed.content?.[0]).toMatchObject({ type: 'heading', attrs: { level: 2 } })
    expect(parsed.content?.[1]?.content?.[1]).toMatchObject({
      type: 'text',
      text: 'the evidence',
      marks: [{ type: 'link', attrs: { href: 'https://example.com/evidence' } }],
    })
    expect(parsed.content?.[2]).toMatchObject({
      type: 'bulletList',
      content: [
        {
          type: 'listItem',
          content: [{ type: 'paragraph' }, { type: 'orderedList' }],
        },
        {
          type: 'listItem',
          content: [{ type: 'paragraph' }, { type: 'paragraph' }],
        },
      ],
    })
    expect(serializeEditor(parsed).content).toBe(markdown)
  })

  it('preserves manual breaks inside list items', () => {
    const document: JSONContent = {
      type: 'doc',
      content: [
        {
          type: 'bulletList',
          content: [
            {
              type: 'listItem',
              content: [
                {
                  type: 'paragraph',
                  content: [
                    { type: 'text', text: 'First line' },
                    { type: 'hardBreak' },
                    { type: 'text', text: 'Second line' },
                  ],
                },
              ],
            },
          ],
        },
      ],
    }

    const serialized = serializeEditor(document).content
    expect(serialized).toBe('- First line  \n    Second line')
    expect(serializeEditor(deserializeContent(serialized)).content).toBe(serialized)
  })

  it('preserves legacy plain-text newlines during editing', () => {
    const content = 'First line\nSecond line'

    expect(serializeEditor(deserializeContent(content)).content).toBe(content)
  })

  it('keeps a block marker after a manual break as literal text', () => {
    const document: JSONContent = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'First line' },
            { type: 'hardBreak' },
            { type: 'text', text: '- literal marker' },
          ],
        },
      ],
    }

    const serialized = serializeEditor(document).content
    expect(serialized).toBe('First line  \n\\- literal marker')
    expect(serializeEditor(deserializeContent(serialized)).content).toBe(serialized)
  })

  it('round-trips escaped link labels and destinations', () => {
    const document: JSONContent = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: 'a]b',
              marks: [
                { type: 'bold' },
                { type: 'link', attrs: { href: 'https://example.com/a(b)' } },
              ],
            },
          ],
        },
      ],
    }

    const serialized = serializeEditor(document).content
    const parsed = deserializeContent(serialized)

    expect(serializeEditor(parsed).content).toBe(serialized)
    expect(parsed.content?.[0]?.content?.[0]?.marks).toEqual(
      expect.arrayContaining([
        { type: 'bold' },
        { type: 'link', attrs: { href: 'https://example.com/a(b)' } },
      ]),
    )
  })

  it('keeps link attributes when emphasis wraps an AI-authored link', () => {
    const parsed = deserializeContent('**[Docs](https://example.com/docs)**')

    expect(parsed.content?.[0]?.content?.[0]?.marks).toEqual(
      expect.arrayContaining([
        { type: 'bold' },
        { type: 'link', attrs: { href: 'https://example.com/docs' } },
      ]),
    )
  })

  it('round-trips code containing Markdown delimiters', () => {
    const document: JSONContent = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'const value = `x`', marks: [{ type: 'code' }] }],
        },
        {
          type: 'codeBlock',
          content: [{ type: 'text', text: '```ts\nconst value = 1\n```' }],
        },
      ],
    }

    const serialized = serializeEditor(document).content
    expect(serialized).toContain('`` const value = `x` ``')
    expect(serialized).toContain('````\n```ts\nconst value = 1\n```\n````')
    expect(serializeEditor(deserializeContent(serialized)).content).toBe(serialized)
  })
})
