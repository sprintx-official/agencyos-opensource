// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ColumnDef } from '@tanstack/react-table'
import { DataTable } from './data-table'

type Row = { id: string; name: string; amount: number }

const rows: Row[] = [
  { id: 'a', name: 'Alpha', amount: 10 },
  { id: 'b', name: 'Beta', amount: 20 },
]

const columns: ColumnDef<Row, unknown>[] = [
  { id: 'name', header: 'Name', accessorKey: 'name', meta: { label: 'Name', pinned: true } },
  { id: 'amount', header: 'Amount', accessorKey: 'amount', meta: { label: 'Amount' } },
]

describe('DataTable grid styling', () => {
  it('renders a row number gutter when rowNumbers is set', () => {
    const markup = renderToStaticMarkup(
      <DataTable<Row> data={rows} columns={columns} getRowId={(r) => r.id} rowNumbers />,
    )
    expect(markup).toContain('>1<')
    expect(markup).toContain('>2<')
  })

  it('omits the gutter when rowNumbers is not set', () => {
    const markup = renderToStaticMarkup(
      <DataTable<Row> data={rows} columns={columns} getRowId={(r) => r.id} />,
    )
    expect(markup).not.toContain('data-row-number')
  })

  it('draws vertical cell borders', () => {
    const markup = renderToStaticMarkup(
      <DataTable<Row> data={rows} columns={columns} getRowId={(r) => r.id} rowNumbers />,
    )
    expect(markup).toContain('border-r border-border/60')
  })

  it('pins the column whose meta says pinned', () => {
    const markup = renderToStaticMarkup(
      <DataTable<Row> data={rows} columns={columns} getRowId={(r) => r.id} rowNumbers />,
    )
    const host = document.createElement('div')
    host.innerHTML = markup
    const cell = host.querySelector('[data-cell-id="a:name"]') as HTMLElement
    expect(cell.style.position).toBe('sticky')
    expect(cell.style.left).toBe('40px')
  })

  it('pins at the table edge without the row number gutter', () => {
    const markup = renderToStaticMarkup(
      <DataTable<Row> data={rows} columns={columns} getRowId={(r) => r.id} />,
    )
    const host = document.createElement('div')
    host.innerHTML = markup
    const cell = host.querySelector('[data-cell-id="a:name"]') as HTMLElement
    expect(cell.style.position).toBe('sticky')
    expect(cell.style.left).toBe('0px')
  })
})

describe('DataTable sticky column opacity', () => {
  it('gives rows an opaque background so sticky cells are not see-through', () => {
    const host = document.createElement('div')
    host.innerHTML = renderToStaticMarkup(
      <DataTable<Row> data={rows} columns={columns} getRowId={(r) => r.id} rowNumbers />,
    )
    const row = host.querySelector('.group\\/row') as HTMLElement
    expect(row.className).toContain('bg-white')
  })

  it('defers to a rowClassName background instead of stacking bg-white', () => {
    const host = document.createElement('div')
    host.innerHTML = renderToStaticMarkup(
      <DataTable<Row>
        data={rows}
        columns={columns}
        getRowId={(r) => r.id}
        rowNumbers
        rowClassName={() => 'bg-slate-50 opacity-60'}
      />,
    )
    const row = host.querySelector('.group\\/row') as HTMLElement
    expect(row.className).toContain('bg-slate-50')
    expect(row.className).not.toContain('bg-white')
  })
})

describe('DataTable column resizing', () => {
  it('keeps the resize handle outside the draggable element', () => {
    const host = document.createElement('div')
    host.innerHTML = renderToStaticMarkup(
      <DataTable<Row> data={rows} columns={columns} getRowId={(r) => r.id} />,
    )
    const handles = host.querySelectorAll('[data-resize-handle]')
    expect(handles.length).toBeGreaterThan(0)
    for (const handle of handles) {
      expect(handle.closest('[data-header-label]')).toBeNull()
    }
  })

  it('never marks the resize handle itself draggable', () => {
    const host = document.createElement('div')
    host.innerHTML = renderToStaticMarkup(
      <DataTable<Row> data={rows} columns={columns} getRowId={(r) => r.id} />,
    )
    for (const handle of host.querySelectorAll('[data-resize-handle]')) {
      expect(handle.getAttribute('draggable')).not.toBe('true')
    }
  })
})

describe('DataTable column groups', () => {
  it('renders a band row spanning the width of its columns', () => {
    const markup = renderToStaticMarkup(
      <DataTable<Row>
        data={rows}
        columns={columns}
        getRowId={(r) => r.id}
        rowNumbers
        columnGroups={[{ id: 'money', label: 'Money', columnIds: ['amount'] }]}
      />,
    )
    expect(markup).toContain('Money')
  })

  it('renders no band row when columnGroups is omitted', () => {
    const markup = renderToStaticMarkup(
      <DataTable<Row> data={rows} columns={columns} getRowId={(r) => r.id} rowNumbers />,
    )
    expect(markup).not.toContain('data-group-row')
  })

  it('leaves ungrouped columns as an unlabelled spacer', () => {
    const markup = renderToStaticMarkup(
      <DataTable<Row>
        data={rows}
        columns={columns}
        getRowId={(r) => r.id}
        rowNumbers
        columnGroups={[{ id: 'money', label: 'Money', columnIds: ['amount'] }]}
      />,
    )
    expect(markup).toContain('data-group-row')
    expect(markup).toContain('data-group-spacer')
  })
})

describe('DataTable header accessory', () => {
  it('renders the accessory between the header and the body', () => {
    const markup = renderToStaticMarkup(
      <DataTable<Row>
        data={rows}
        columns={columns}
        getRowId={(r) => r.id}
        headerAccessory={<div data-accessory>Quick add</div>}
      />,
    )
    expect(markup).toContain('data-accessory')
    expect(markup.indexOf('data-accessory')).toBeLessThan(markup.indexOf('Alpha'))
  })

  it('renders nothing extra when no accessory is given', () => {
    const markup = renderToStaticMarkup(
      <DataTable<Row> data={rows} columns={columns} getRowId={(r) => r.id} />,
    )
    expect(markup).not.toContain('data-accessory')
  })
})
