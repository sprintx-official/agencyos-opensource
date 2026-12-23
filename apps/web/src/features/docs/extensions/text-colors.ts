type TextColorKey = 'red' | 'orange' | 'amber' | 'green' | 'blue' | 'purple' | 'pink' | 'gray'

interface TextColor {
  key: TextColorKey
  value: string
  label: string
}

export const TEXT_COLORS: TextColor[] = [
  { key: 'red', value: '#dc2626', label: 'Red' },
  { key: 'orange', value: '#ea580c', label: 'Orange' },
  { key: 'amber', value: '#b45309', label: 'Amber' },
  { key: 'green', value: '#16a34a', label: 'Green' },
  { key: 'blue', value: '#2563eb', label: 'Blue' },
  { key: 'purple', value: '#9333ea', label: 'Purple' },
  { key: 'pink', value: '#db2777', label: 'Pink' },
  { key: 'gray', value: '#6b7280', label: 'Gray' },
]
