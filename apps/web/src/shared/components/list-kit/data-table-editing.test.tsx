// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { ColumnDef } from '@tanstack/react-table'
import { DataTable } from './data-table'

type Row = { id: string; name: string; amount: number }

const rows: Row[] = [
  { id: 'a', name: 'Alpha', amount: 10 },
  { id: 'b', name: 'Beta', amount: 20 },
]

const columns: ColumnDef<Row, unknown>[] = [
  { id: 'name', header: 'Name', accessorKey: 'name', meta: { label: 'Name' } },
  { id: 'amount', header: 'Amount', accessorKey: 'amount', meta: { label: 'Amount' } },
]

const editing = {
  isEditable: (_row: Row, columnId: string) => columnId === 'amount',
  renderEditor: () => <input data-testid="editor" />,
}

function render(ui: React.ReactElement) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  act(() => root.render(ui))
  return { container, unmount: () => act(() => root.unmount()) }
}

const dblclick = (el: HTMLElement) =>
  act(() => {
    el.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))
  })

describe('DataTable inline editing', () => {
  it('renders no active outline without the editing prop', () => {
    const { container, unmount } = render(
      <DataTable<Row> data={rows} columns={columns} getRowId={(r) => r.id} rowNumbers />,
    )
    const cell = container.querySelector('[data-cell-id="a:amount"]') as HTMLElement
    act(() => cell.click())
    expect(container.querySelector('[data-active-cell]')).toBeNull()
    unmount()
  })

  it('marks a clicked cell active when editing is supplied', () => {
    const { container, unmount } = render(
      <DataTable<Row>
        data={rows}
        columns={columns}
        getRowId={(r) => r.id}
        rowNumbers
        editing={editing}
      />,
    )
    const cell = container.querySelector('[data-cell-id="a:amount"]') as HTMLElement
    act(() => cell.click())
    expect(container.querySelector('[data-active-cell]')).not.toBeNull()
    unmount()
  })

  it('opens the editor on double click of an editable cell', () => {
    const { container, unmount } = render(
      <DataTable<Row>
        data={rows}
        columns={columns}
        getRowId={(r) => r.id}
        rowNumbers
        editing={editing}
      />,
    )
    dblclick(container.querySelector('[data-cell-id="a:amount"]') as HTMLElement)
    expect(container.querySelector('[data-testid="editor"]')).not.toBeNull()
    unmount()
  })

  it('does not open an editor on a non-editable cell', () => {
    const { container, unmount } = render(
      <DataTable<Row>
        data={rows}
        columns={columns}
        getRowId={(r) => r.id}
        rowNumbers
        editing={editing}
      />,
    )
    dblclick(container.querySelector('[data-cell-id="a:name"]') as HTMLElement)
    expect(container.querySelector('[data-testid="editor"]')).toBeNull()
    unmount()
  })
})
