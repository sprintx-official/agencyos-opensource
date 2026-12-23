export const PANEL_WIDTH = 268
export const PANEL_MAX_HEIGHT = 340

const GAP = 4
const MARGIN = 8

export interface AnchorRect {
  top: number
  bottom: number
  left: number
}

export interface Viewport {
  width: number
  height: number
}

// Flips above only when the panel's real height (not its max cap) doesn't fit below
export function anchoredPosition(
  rect: AnchorRect,
  panelHeight: number,
  viewport: Viewport,
): { top: number; left: number } {
  const left = Math.max(MARGIN, Math.min(rect.left, viewport.width - PANEL_WIDTH - MARGIN))
  const below = rect.bottom + GAP
  const top =
    below + panelHeight > viewport.height ? Math.max(MARGIN, rect.top - panelHeight - GAP) : below
  return { top, left }
}
