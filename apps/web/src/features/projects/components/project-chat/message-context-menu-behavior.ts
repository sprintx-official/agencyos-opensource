export function shouldUseNativeMessageContextMenu(
  target: EventTarget | null,
  messageRoot: Node,
  selection: Selection | null = window.getSelection(),
): boolean {
  if (target instanceof Element && target.closest('a[href]')) return true
  if (!selection || selection.isCollapsed || selection.rangeCount === 0) return false

  const range = selection.getRangeAt(0)
  return messageRoot.contains(range.commonAncestorContainer) || range.intersectsNode(messageRoot)
}
