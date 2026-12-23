import { Table } from '@tiptap/extension-table'
import { columnResizing } from '@tiptap/pm/tables'

export const DocumentTable = Table.extend({
  addProseMirrorPlugins() {
    const plugins = this.parent?.() ?? []
    if (!this.options.resizable || this.editor.isEditable) return plugins

    // Editing becomes available after loading; resize gestures check view.editable.
    return [
      columnResizing({
        handleWidth: this.options.handleWidth,
        cellMinWidth: this.options.cellMinWidth,
        defaultCellMinWidth: this.options.cellMinWidth,
        View: this.options.View,
        lastColumnResizable: this.options.lastColumnResizable,
      }),
      ...plugins,
    ]
  },
})
