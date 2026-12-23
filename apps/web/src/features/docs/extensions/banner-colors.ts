export type BannerColorKey =
  | 'orange'
  | 'yellow'
  | 'green'
  | 'blue'
  | 'purple'
  | 'pink'
  | 'red'
  | 'gray'

interface BannerColor {
  key: BannerColorKey
  bg: string
  border: string
}

export const BANNER_COLORS: BannerColor[] = [
  { key: 'orange', bg: '#fde4c8', border: '#f4c590' },
  { key: 'yellow', bg: '#fdf3c8', border: '#f0dd8a' },
  { key: 'green', bg: '#d6ecd6', border: '#a9d4ad' },
  { key: 'blue', bg: '#d6e7f5', border: '#a8c8e8' },
  { key: 'purple', bg: '#e3dcf2', border: '#beb0e0' },
  { key: 'pink', bg: '#f7dde0', border: '#e6b3ba' },
  { key: 'red', bg: '#f5d5d2', border: '#e0a39d' },
  { key: 'gray', bg: '#ebebe7', border: '#cfcfc9' },
]

const BANNER_COLOR_KEYS: BannerColorKey[] = BANNER_COLORS.map((c) => c.key)

export const DEFAULT_BANNER_COLOR: BannerColorKey = 'orange'

export function isBannerColor(value: unknown): value is BannerColorKey {
  return typeof value === 'string' && (BANNER_COLOR_KEYS as string[]).includes(value)
}
