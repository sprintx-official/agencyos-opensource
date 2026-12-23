import { Node, mergeAttributes } from '@tiptap/core'
import { DEFAULT_BANNER_COLOR, isBannerColor, type BannerColorKey } from './banner-colors'

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    banner: {
      setBanner: (options?: { color?: BannerColorKey }) => ReturnType
      unsetBanner: () => ReturnType
      setBannerColor: (color: BannerColorKey) => ReturnType
    }
  }
}

export const Banner = Node.create({
  name: 'banner',
  group: 'block',
  content: 'block+',
  defining: true,

  addAttributes() {
    return {
      color: {
        default: DEFAULT_BANNER_COLOR,
        parseHTML: (el) => {
          const raw = (el as HTMLElement).getAttribute('data-color')
          return isBannerColor(raw) ? raw : DEFAULT_BANNER_COLOR
        },
        renderHTML: (attrs) => ({ 'data-color': attrs.color }),
      },
    }
  },

  parseHTML() {
    return [{ tag: 'div[data-banner]' }]
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes({ 'data-banner': '' }, HTMLAttributes), 0]
  },

  addCommands() {
    return {
      setBanner:
        (options) =>
        ({ commands }) =>
          commands.wrapIn(this.name, {
            color: options?.color ?? DEFAULT_BANNER_COLOR,
          }),
      unsetBanner:
        () =>
        ({ commands }) =>
          commands.lift(this.name),
      setBannerColor:
        (color) =>
        ({ commands }) =>
          commands.updateAttributes(this.name, { color }),
    }
  },
})
