export function fitColumnWidth(root: HTMLElement, columnId: string, min = 60, max = 800) {
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d')
  if (!context) return min
  const elements = [...root.querySelectorAll<HTMLElement>('[data-column-id]')].filter(
    (el) => el.dataset.columnId === columnId,
  )
  let width = min
  for (const element of elements) {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
    let contentWidth = 0
    while (walker.nextNode()) {
      const node = walker.currentNode
      const parent = node.parentElement!
      if (
        !parent.getClientRects().length ||
        parent.closest('button[data-row-peek], button[data-column-menu]')
      )
        continue
      const style = getComputedStyle(parent)
      context.font = style.font || `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
      contentWidth += context.measureText(node.textContent?.trim() ?? '').width
    }
    const icons = [...element.querySelectorAll('svg, img')].reduce(
      (sum, icon) => sum + icon.getBoundingClientRect().width + 4,
      0,
    )
    width = Math.max(width, contentWidth + icons + 32)
  }
  return Math.min(max, Math.ceil(width))
}
