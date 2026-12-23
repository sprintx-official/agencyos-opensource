interface ColorSwatchProps {
  color: string
  active: boolean
  size: number
  onClick: () => void
}

export function ColorSwatch({ color, active, size, onClick }: ColorSwatchProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-full transition-transform hover:scale-110 flex-shrink-0"
      style={{
        width: size,
        height: size,
        backgroundColor: color,
        outline: active ? `2px solid ${color}` : 'none',
        outlineOffset: 2,
      }}
    />
  )
}
