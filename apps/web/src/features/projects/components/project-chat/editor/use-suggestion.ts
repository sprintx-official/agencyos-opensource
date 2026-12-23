import { Extension } from '@tiptap/core'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import type { PickerTab } from '../composer-picker'

export interface MentionMatch {
  tab: PickerTab
  query: string
  from: number
  to: number
}

interface MentionWatcherOptions {
  onChange: (match: MentionMatch | null) => void
}

// @-run length picks the tab: 1=people, 2=tasks, 3=blockers, 4=docs, 5=files.
const TRIGGER_RE = /(?:^|\s)(@{1,5})([\w-]*)$/

function tabFor(count: number): PickerTab {
  if (count === 2) return 'tasks'
  if (count === 3) return 'blockers'
  if (count === 4) return 'docs'
  if (count >= 5) return 'files'
  return 'people'
}

const mentionWatcherKey = new PluginKey('chat-mention-watcher')

export const MentionWatcher = Extension.create<MentionWatcherOptions>({
  name: 'mentionWatcher',

  addOptions() {
    return { onChange: () => {} }
  },

  addProseMirrorPlugins() {
    const { onChange } = this.options
    let lastEmitted: string | null = null

    return [
      new Plugin({
        key: mentionWatcherKey,
        view: () => ({
          update: (view) => {
            const { state } = view
            const { selection } = state
            if (!selection.empty) {
              if (lastEmitted !== null) {
                lastEmitted = null
                onChange(null)
              }
              return
            }

            const $from = selection.$from
            const textBefore = $from.parent.textBetween(0, $from.parentOffset, undefined, '￼')

            const m = textBefore.match(TRIGGER_RE)
            if (!m) {
              if (lastEmitted !== null) {
                lastEmitted = null
                onChange(null)
              }
              return
            }

            const ats = m[1]
            const query = m[2]
            const matchTextLen = m[0].length - (m[0].startsWith('@') ? 0 : 1) // strip leading whitespace if any
            const cursorPos = selection.from
            const from = cursorPos - matchTextLen
            const to = cursorPos
            const tab = tabFor(ats.length)
            const next: MentionMatch = { tab, query, from, to }

            const sig = `${tab}|${query}|${from}|${to}`
            if (sig !== lastEmitted) {
              lastEmitted = sig
              onChange(next)
            }
          },
        }),
      }),
    ]
  },
})
