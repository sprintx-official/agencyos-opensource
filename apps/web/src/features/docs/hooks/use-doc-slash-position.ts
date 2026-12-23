import { useLayoutEffect, useState, type RefObject } from 'react'
import type { Editor } from '@tiptap/core'
import {
  dismissDocumentSlash,
  type DocumentSlashState,
} from '../extensions/document-slash-extension'

export function useDocSlashPosition(
  editor: Editor,
  match: DocumentSlashState,
  menu: RefObject<HTMLDivElement | null>,
  compact: boolean,
) {
  const [style, setStyle] = useState<React.CSSProperties>({ visibility: 'hidden' })

  useLayoutEffect(() => {
    function position() {
      const element = editor.view.dom.querySelector('.doc-slash-query')
      const panel = menu.current
      if (!element || !panel) return
      const anchor = element.getClientRects()[0] ?? element.getBoundingClientRect()
      const viewport = window.visualViewport
      const viewportTop = viewport?.offsetTop ?? 0
      const viewportLeft = viewport?.offsetLeft ?? 0
      const viewportHeight = viewport?.height ?? window.innerHeight
      const viewportWidth = viewport?.width ?? window.innerWidth
      const viewportBottom = viewportTop + viewportHeight
      if (anchor.bottom < viewportTop || anchor.top > viewportBottom) {
        dismissDocumentSlash(editor)
        return
      }
      let parent = editor.view.dom.parentElement
      while (parent && parent !== document.body) {
        if (/(auto|scroll|hidden)/.test(getComputedStyle(parent).overflowY)) {
          const bounds = parent.getBoundingClientRect()
          if (anchor.bottom < bounds.top || anchor.top > bounds.bottom) {
            dismissDocumentSlash(editor)
            return
          }
        }
        parent = parent.parentElement
      }
      const width = Math.min(compact ? 260 : 440, viewportWidth - 16)
      const below = viewportBottom - anchor.bottom - 14
      const above = anchor.top - viewportTop - 14
      const desiredHeight = Math.min(panel.scrollHeight, 480)
      const flip = below < desiredHeight && above > below
      const maxHeight = Math.max(64, Math.min(480, flip ? above : below))
      const height = Math.min(panel.scrollHeight, maxHeight)
      setStyle({
        width,
        maxHeight,
        left: Math.max(
          viewportLeft + 8,
          Math.min(anchor.left - 4, viewportLeft + viewportWidth - width - 8),
        ),
        top: Math.max(viewportTop + 8, flip ? anchor.top - height - 6 : anchor.bottom + 6),
        visibility: 'visible',
      })
    }
    position()
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(position)
    if (menu.current) observer?.observe(menu.current)
    document.addEventListener('scroll', position, true)
    window.addEventListener('resize', position)
    window.visualViewport?.addEventListener('resize', position)
    window.visualViewport?.addEventListener('scroll', position)
    return () => {
      observer?.disconnect()
      document.removeEventListener('scroll', position, true)
      window.removeEventListener('resize', position)
      window.visualViewport?.removeEventListener('resize', position)
      window.visualViewport?.removeEventListener('scroll', position)
    }
  }, [editor, match, menu, compact])

  return style
}
