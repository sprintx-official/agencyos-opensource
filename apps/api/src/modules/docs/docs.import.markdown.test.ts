import { describe, it, expect } from 'vitest'
import { markdownToTiptapHtml } from './docs.import.markdown'

describe('markdownToTiptapHtml', () => {
  it('converts headings, clamping h4+ to h3', () => {
    expect(markdownToTiptapHtml('# A\n## B\n### C\n#### D')).toContain('<h1>A</h1>')
    expect(markdownToTiptapHtml('#### D')).toContain('<h3>D</h3>')
  })

  it('converts bold/italic/strike/code', () => {
    const html = markdownToTiptapHtml('**b** *i* ~~s~~ `c`')
    expect(html).toContain('<strong>b</strong>')
    expect(html).toContain('<em>i</em>')
    expect(html).toContain('<s>s</s>')
    expect(html).toContain('<code>c</code>')
  })

  it('converts flat task lists to TipTap taskList markup', () => {
    const html = markdownToTiptapHtml('- [ ] open\n- [x] done')
    expect(html).toContain('data-type="taskList"')
    expect(html).toMatch(/data-checked="true"[\s\S]*done/)
    expect(html).toMatch(/data-checked="false"[\s\S]*open/)
  })

  it('leaves mixed task/non-task lists as a plain <ul>', () => {
    const html = markdownToTiptapHtml('- [ ] a\n- b\n- [x] c')
    expect(html).not.toMatch(/<ul data-type="taskList">[\s\S]*<li>b<\/li>/)
    expect(html).toMatch(/<li>\s*b\s*<\/li>/)
  })

  it('rewrites image URLs using the provided urlMap', () => {
    const html = markdownToTiptapHtml('![alt](files/abc/x.png)', {
      urlMap: { 'files/abc/x.png': 'https://r2/abc.png' },
    })
    expect(html).toContain('<img src="https://r2/abc.png"')
  })

  it('leaves images with no map entry as the original href', () => {
    const html = markdownToTiptapHtml('![alt](files/abc/x.png)')
    expect(html).toContain('src="files/abc/x.png"')
  })

  it('strips disallowed HTML (script, iframe) from markdown passthrough', () => {
    const html = markdownToTiptapHtml('<script>alert(1)</script>\n\nhello')
    expect(html).not.toContain('<script')
    expect(html).toContain('hello')
  })

  it('converts GFM tables', () => {
    const md = '| A | B |\n|---|---|\n| 1 | 2 |'
    const html = markdownToTiptapHtml(md)
    expect(html).toContain('<table>')
    expect(html).toContain('<th>A</th>')
    expect(html).toContain('<td>1</td>')
  })

  it('strips on* event handler attributes', () => {
    const html = markdownToTiptapHtml('<p onclick="alert(1)">hi</p>')
    expect(html).not.toMatch(/onclick/i)
    expect(html).toContain('hi')
  })

  it('strips javascript: URLs from links', () => {
    const html = markdownToTiptapHtml('[click](javascript:alert(1))')
    expect(html).not.toMatch(/javascript:/i)
  })

  it('strips img onerror attribute', () => {
    const html = markdownToTiptapHtml('![x](https://example.com/a.png "t")')
    expect(html).toContain('<img')
    const hack = markdownToTiptapHtml('<img src="x" onerror="alert(1)">')
    expect(hack).not.toMatch(/onerror/i)
  })

  it('strips HTML comments and CDATA payload leaks', () => {
    const html = markdownToTiptapHtml('<!-- secret --><img src="x" onerror="a">hi')
    expect(html).not.toContain('secret')
    expect(html).not.toMatch(/onerror/i)
    expect(html).toContain('hi')
  })

  it('strips self-closing tags not in the allow list', () => {
    const html = markdownToTiptapHtml('<foo/><g/>hi')
    expect(html).not.toContain('<foo')
    expect(html).not.toContain('<g')
    expect(html).toContain('hi')
  })

  it('escapes HTML-special chars in image alt', () => {
    const html = markdownToTiptapHtml('![alt with "quote" and <tag>](x.png)')
    expect(html).toContain('&quot;')
    expect(html).not.toContain('<tag>')
  })

  it('preserves image title attribute', () => {
    const html = markdownToTiptapHtml('![alt](x.png "hover text")')
    expect(html).toContain('title="hover text"')
  })

  it('converts ordered lists', () => {
    const html = markdownToTiptapHtml('1. a\n2. b')
    expect(html).toContain('<ol>')
    expect(html).toContain('<li>')
  })

  it('preserves fenced code block language class', () => {
    const html = markdownToTiptapHtml('```ts\nconst x = 1\n```')
    expect(html).toContain('<pre>')
    expect(html).toContain('language-ts')
  })
})
