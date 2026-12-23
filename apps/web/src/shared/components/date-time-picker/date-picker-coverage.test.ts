import { readFileSync, readdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'

function sourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const file = join(directory, entry.name)
    return entry.isDirectory()
      ? sourceFiles(file)
      : /\.tsx?$/.test(file) && !/\.(test|spec)\./.test(file)
        ? [file]
        : []
  })
}

describe('date picker coverage', () => {
  // Parses every source file, which outlasts the default 5s when the whole suite runs.
  it('keeps feature code from bypassing the shared date picker', { timeout: 30_000 }, () => {
    const violations: string[] = []
    const root = join(import.meta.dirname, '../../..')
    for (const file of sourceFiles(root)) {
      const source = ts.createSourceFile(
        file,
        readFileSync(file, 'utf8'),
        ts.ScriptTarget.Latest,
        true,
      )
      function report(node: ts.Node, reason: string) {
        const line = source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1
        violations.push(`${relative(root, file)}:${line}: ${reason}`)
      }
      function visit(node: ts.Node) {
        if (
          ts.isCallExpression(node) &&
          ts.isPropertyAccessExpression(node.expression) &&
          node.expression.name.text === 'showPicker'
        ) {
          report(node, 'Native showPicker() bypasses the shared calendar')
        }
        if (
          (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) &&
          node.tagName.getText(source) === 'input'
        ) {
          const type = node.attributes.properties.find(
            (attribute) =>
              ts.isJsxAttribute(attribute) && attribute.name.getText(source) === 'type',
          )
          if (type && ts.isJsxAttribute(type) && type.initializer) {
            const value = ts.isJsxExpression(type.initializer)
              ? type.initializer.expression
              : type.initializer
            if (
              value &&
              ts.isStringLiteral(value) &&
              ['date', 'datetime-local'].includes(value.text)
            ) {
              report(node, 'Use DateInput for date fields')
            }
          }
        }
        ts.forEachChild(node, visit)
      }
      visit(source)
    }
    expect(violations).toEqual([])
  })
})
