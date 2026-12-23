# list-kit

Shared ClickUp-style grid table. `DataTable` owns the header, rows, cell borders, column
resize/drag-reorder, show/hide preferences, selection, sorting, and row context menus.

Consumers supply `ColumnDef[]`. The array **must be referentially stable** — memoize it and route
callbacks through a live ref, otherwise cells unmount on every parent render and open dropdowns
close mid-interaction.

## Optional capabilities

Everything below is opt-in. A table that passes none of it gets today's behavior plus the grid
styling.

### `rowNumbers`

Numbers each row in a 40px sticky gutter. When `selection` is also set, the gutter shows the row
number and swaps to the checkbox on hover or while the row is selected. Without `rowNumbers`, a
table with `selection` keeps the always-visible 32px checkbox.

### `meta.pinned` / `meta.align`

```tsx
{ id: 'employee', header: 'Employee', meta: { label: 'Employee', pinned: true } }
{ id: 'net', header: 'Net', meta: { label: 'Net', align: 'right' } }
```

`pinned` freezes a column against horizontal scroll and takes effect only alongside `rowNumbers`,
since it offsets against the gutter. `align: 'right'` right-aligns header and cell — use it for
numeric columns.

### `columnGroups`

Adds a band row above the header. Columns not named in any group render as an unlabelled spacer,
and adjacent columns in the same group merge into one band.

```tsx
columnGroups={[
  { id: 'days', label: 'Days', columnIds: ['totalDays', 'daysWorked'] },
  { id: 'totals', label: 'Totals', columnIds: ['gross', 'deductions', 'net'] },
]}
```

### `editing`

Supplying `editing` is what switches on active-cell tracking and keyboard grid navigation. Omit it
and clicks behave exactly as they did before — this is why existing list views were unaffected by
the grid work.

```tsx
editing={{
  isEditable: (row, columnId) => columnId === 'amount' && row.status === 'DRAFT',
  renderEditor: ({ row, columnId, close }) => <MyEditor row={row} onDone={close} />,
}}
```

The component decides _when_ a cell is editing; the consumer decides _what_ the editor is. Keys:
arrows move the active cell, `Enter` opens an editable cell (inert on a derived one), `Esc` closes
the editor and keeps the cell active, `Tab` moves right. `Space` still triggers `onRowPeek` when no
editor is open.

### `headerAccessory`

A node rendered between the header row and the first body row — used by the accounts table for its
quick-add row.
