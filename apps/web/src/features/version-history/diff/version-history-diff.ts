import { sanitizeVersionHistoryHtml } from './version-history-html'

type DiffOperation<T> = {
  kind: 'equal' | 'insert' | 'delete'
  value: T
}

const ATOMIC_TAGS = new Set(['audio', 'hr', 'iframe', 'img', 'table', 'video'])
const BLOCK_TAGS = new Set([
  'blockquote',
  'div',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'li',
  'ol',
  'p',
  'pre',
  'table',
  'ul',
])

export function buildVersionHistoryDiff(previous: string, selected: string): string {
  const before = parseBody(sanitizeVersionHistoryHtml(previous))
  const after = parseBody(sanitizeVersionHistoryHtml(selected))
  const output = document.implementation.createHTMLDocument('')
  const length = Math.max(before.childNodes.length, after.childNodes.length)

  for (let index = 0; index < length; index += 1) {
    for (const node of diffNode(before.childNodes[index], after.childNodes[index], output)) {
      output.body.append(node)
    }
  }
  return output.body.innerHTML
}

function lcsDiff<T>(
  before: T[],
  after: T[],
  equal: (left: T, right: T) => boolean,
): DiffOperation<T>[] {
  if (before.length * after.length > 40_000) {
    return [
      ...before.map((value): DiffOperation<T> => ({ kind: 'delete', value })),
      ...after.map((value): DiffOperation<T> => ({ kind: 'insert', value })),
    ]
  }
  const matrix = Array.from({ length: before.length + 1 }, () =>
    Array<number>(after.length + 1).fill(0),
  )
  for (let left = before.length - 1; left >= 0; left -= 1) {
    for (let right = after.length - 1; right >= 0; right -= 1) {
      matrix[left][right] = equal(before[left], after[right])
        ? matrix[left + 1][right + 1] + 1
        : Math.max(matrix[left + 1][right], matrix[left][right + 1])
    }
  }

  const operations: DiffOperation<T>[] = []
  let left = 0
  let right = 0
  while (left < before.length && right < after.length) {
    if (equal(before[left], after[right])) {
      operations.push({ kind: 'equal', value: after[right] })
      left += 1
      right += 1
    } else if (matrix[left + 1][right] >= matrix[left][right + 1]) {
      operations.push({ kind: 'delete', value: before[left] })
      left += 1
    } else {
      operations.push({ kind: 'insert', value: after[right] })
      right += 1
    }
  }
  while (left < before.length) operations.push({ kind: 'delete', value: before[left++] })
  while (right < after.length) operations.push({ kind: 'insert', value: after[right++] })
  return operations
}

function diffNode(before: Node | undefined, after: Node | undefined, output: Document): Node[] {
  if (!before && !after) return []
  if (!before) return [changeNode(after!, 'added', output)]
  if (!after) return [changeNode(before, 'removed', output)]

  if (before.nodeType === Node.TEXT_NODE && after.nodeType === Node.TEXT_NODE) {
    return diffText(before.textContent ?? '', after.textContent ?? '', output)
  }
  if (before.nodeType !== Node.ELEMENT_NODE || after.nodeType !== Node.ELEMENT_NODE) {
    return [changeNode(before, 'removed', output), changeNode(after, 'added', output)]
  }

  const beforeElement = before as Element
  const afterElement = after as Element
  const tag = afterElement.tagName.toLowerCase()
  if (
    beforeElement.tagName !== afterElement.tagName ||
    attributesKey(beforeElement) !== attributesKey(afterElement) ||
    (ATOMIC_TAGS.has(tag) && beforeElement.outerHTML !== afterElement.outerHTML)
  ) {
    return [changeNode(beforeElement, 'removed', output), changeNode(afterElement, 'added', output)]
  }
  if (ATOMIC_TAGS.has(tag)) return [output.importNode(afterElement, true)]

  const element = output.importNode(afterElement, false) as Element
  const length = Math.max(beforeElement.childNodes.length, afterElement.childNodes.length)
  for (let index = 0; index < length; index += 1) {
    for (const child of diffNode(
      beforeElement.childNodes[index],
      afterElement.childNodes[index],
      output,
    )) {
      element.append(child)
    }
  }
  return [element]
}

function diffText(before: string, after: string, output: Document): Node[] {
  const operations = lcsDiff(tokenize(before), tokenize(after), (left, right) => left === right)
  return operations.map((operation) => {
    if (operation.kind === 'equal' || /^\s+$/.test(operation.value)) {
      return output.createTextNode(operation.value)
    }
    const element = output.createElement(operation.kind === 'insert' ? 'ins' : 'del')
    element.dataset.versionChange = operation.kind === 'insert' ? 'added' : 'removed'
    element.textContent = operation.value
    return element
  })
}

function changeNode(node: Node, kind: 'added' | 'removed', output: Document): Node {
  const element = node.nodeType === Node.ELEMENT_NODE ? (node as Element) : null
  const tag = element?.tagName.toLowerCase()
  const block = Boolean(tag && (ATOMIC_TAGS.has(tag) || BLOCK_TAGS.has(tag)))
  const wrapper = output.createElement(block ? 'div' : kind === 'added' ? 'ins' : 'del')
  wrapper.dataset.versionChange = block ? `${kind}-block` : kind
  wrapper.append(output.importNode(node, true))
  return wrapper
}

function tokenize(value: string): string[] {
  return value.match(/\s+|[\p{L}\p{N}_]+|[^\s]/gu) ?? []
}

function attributesKey(element: Element): string {
  return Array.from(element.attributes)
    .map(({ name, value }) => `${name}=${value}`)
    .sort()
    .join('|')
}

function parseBody(html: string): HTMLElement {
  return new DOMParser().parseFromString(html, 'text/html').body
}
