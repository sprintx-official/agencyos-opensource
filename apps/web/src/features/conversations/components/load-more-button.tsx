interface Props {
  onClick: () => void
  isFetching: boolean
}

export function LoadMoreButton({ onClick, isFetching }: Props) {
  return (
    <button
      type="button"
      onClick={() => onClick()}
      disabled={isFetching}
      className="w-full px-5 py-1.5 text-left text-[11px] text-muted hover:text-ink transition-colors disabled:opacity-50"
    >
      {isFetching ? 'Loading…' : 'Load more'}
    </button>
  )
}
