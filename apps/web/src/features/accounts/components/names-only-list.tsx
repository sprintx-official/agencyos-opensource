/** What an account shows of records whose module the viewer's role does not include. */
export function NamesOnlyList({ names, empty }: { names: string[]; empty: string }) {
  return (
    <div className="bg-white border border-border rounded-xl divide-y divide-border">
      {names.length === 0 && <p className="p-4 text-sm text-muted">{empty}</p>}
      {names.map((name, index) => (
        <p key={index} className="px-5 py-3 text-sm text-ink break-words">
          {name}
        </p>
      ))}
    </div>
  )
}
