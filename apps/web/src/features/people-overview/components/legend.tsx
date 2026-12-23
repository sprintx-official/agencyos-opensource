function Swatch({ cls, label }: { cls: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1">
      <span className={`w-1.5 h-1.5 rounded-full ${cls}`} />
      <span>{label}</span>
    </span>
  )
}

export function Legend() {
  return (
    <div className="flex items-center gap-x-3 gap-y-1 flex-wrap text-[10.5px] text-muted">
      <span>
        <span className="font-semibold text-ink">bold</span> tracked
      </span>
      <span className="text-muted">·</span>
      <span className="text-muted">w</span>
      <span className="-ml-2">worked</span>
      <span className="font-medium text-amber-600">b</span>
      <span className="-ml-2">bench</span>
      <span className="font-medium text-blue-600">l</span>
      <span className="-ml-2">leave</span>
      <span className="w-px h-3 bg-border" />
      <Swatch cls="bg-emerald-500" label="present" />
      <Swatch cls="bg-amber-500" label="late" />
      <Swatch cls="bg-red-500" label="missed" />
      <Swatch cls="bg-blue-500" label="leave" />
    </div>
  )
}
