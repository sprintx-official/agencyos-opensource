interface Props {
  active: boolean
  onClick: () => void
}

export function MyDeskRow({ active, onClick }: Props) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'true' : undefined}
      className={`w-full text-left px-3 py-1 border-l-2 transition-colors ${
        active ? 'bg-warm border-l-ink' : 'hover:bg-warm/50 border-l-transparent'
      }`}
    >
      <div className="flex items-center gap-2 min-w-0">
        <img
          src="/desk-icon.png"
          alt=""
          aria-hidden="true"
          className="w-6 h-6 shrink-0 object-contain"
        />
        <p
          className={`flex-1 min-w-0 truncate text-[13px] leading-6 ${
            active ? 'font-semibold text-ink' : 'font-normal text-muted'
          }`}
        >
          My Desk
        </p>
      </div>
    </button>
  )
}
