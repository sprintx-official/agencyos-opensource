import type { AssetType } from '../types'

const PATHS = {
  LAPTOP: 'M3 5h18v10H3zM2 19h20',
  DESKTOP: 'M4 4h16v11H4zM9 19h6M10 15v4M14 15v4',
  MONITOR: 'M2 4h20v12H2zM8 20h8M12 16v4',
  KEYBOARD:
    'M3 6h18v12H3zM6 9h.01M9 9h.01M12 9h.01M15 9h.01M18 9h.01M6 12h.01M9 12h.01M18 12h.01M8 15h8',
  MOUSE: 'M12 3a5 5 0 0 0-5 5v8a5 5 0 0 0 10 0V8a5 5 0 0 0-5-5zM12 7v3',
  HEADSET:
    'M4 13v-1a8 8 0 0 1 16 0v1M4 13a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2 1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1zM20 13a2 2 0 0 0-2 2v2a2 2 0 0 0 2 2 1 1 0 0 0 1-1v-4a1 1 0 0 0-1-1z',
  TABLET: 'M5 3h14v18H5zM11 18h2',
  PHONE: 'M7 2h10v20H7zM11 18h2',
  ACCESS_CARD: 'M4 3h16v18H4zM10 7h4',
  PRINTER:
    'M6 9V3h12v6M6 17H4a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2M6 14h12v7H6zM18 12h.01',
  WEBCAM: 'M4 11a8 8 0 1 0 16 0 8 8 0 0 0-16 0ZM9 11a3 3 0 1 0 6 0 3 3 0 0 0-6 0ZM12 19v3M9 22h6',
  DOCKING_STATION: 'M4 8h16v8H4zM8 12h.01M12 12h.01M16 12h.01M7 20h10M12 16v4',
  CHARGER: 'M13 2 5 14h6l-1 8 9-13h-6z',
  ROUTER: 'M4 12h16v7H4zM7 15h.01M10 15h.01M14 15h3M8 9a6 6 0 0 1 8 0M5 6a10 10 0 0 1 14 0',
  STORAGE_DEVICE:
    'M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM7 8h10M7 12h10M8 17h.01M12 17h4',
  ELECTRONICS: 'M13 2 5 14h6l-1 8 9-13h-6z',
  AIR_CONDITIONER: 'M4 5h16v6H4zM7 15h10M8 19h8M8 8h.01M17 8h.01',
  WATER_DISPENSER: 'M8 3h8v6l-2 3v8H10v-8L8 9zM11 15h2M12 3v6',
  FURNITURE: 'M5 10V6h14v4M6 10h12v10M8 20v-6M16 20v-6M5 14h14',
  OTHER: 'M21 8 12 3 3 8v8l9 5 9-5V8ZM3 8l9 5 9-5M12 13v8',
} as const

export function AssetTypeIcon({ type, className }: { type: AssetType; className?: string }) {
  const path = type in PATHS ? PATHS[type as keyof typeof PATHS] : PATHS.OTHER

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d={path} />
    </svg>
  )
}
