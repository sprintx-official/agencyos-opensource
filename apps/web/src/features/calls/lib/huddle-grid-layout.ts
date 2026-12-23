interface HuddleGridLayout {
  columns: number
  rows: number
  label: string
  centered: boolean
}

export function getHuddleGridLayout(tileCount: number): HuddleGridLayout {
  const count = Math.max(1, tileCount)
  const columns = count <= 1 ? 1 : count <= 4 ? 2 : count <= 9 ? 3 : count <= 16 ? 4 : 5
  const rows = Math.ceil(count / columns)
  return {
    columns,
    rows,
    label: `Grid ${columns}x${rows}`,
    centered: true,
  }
}
