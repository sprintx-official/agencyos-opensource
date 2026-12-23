import { useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useUpdateAccountFields } from '@/features/accounts/api'
import { useTagsMeta } from '@/features/accounts/filters/use-filter-meta'
import type { AccountTagInfo } from '@agencyos/types'
import { DropdownPopover } from './dropdown-popover'

interface TagsCellProps {
  accountId: string
  tags: AccountTagInfo[]
}

export function TagsCell({ accountId, tags }: TagsCellProps) {
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const queryClient = useQueryClient()

  const { data: allTags = [] } = useTagsMeta(open)

  const setTags = useUpdateAccountFields(accountId, {
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['accounts'],
        predicate: (q) => Array.isArray(q.queryKey) && q.queryKey[1] !== 'select-options',
      })
    },
  })

  function toggle(tagId: string) {
    const has = tags.some((t) => t.id === tagId)
    const nextIds = has
      ? tags.filter((t) => t.id !== tagId).map((t) => t.id)
      : [...tags.map((t) => t.id), tagId]
    setTags.mutate({ tagIds: nextIds })
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="text-left w-full hover:bg-warm/50 rounded px-1 -mx-1 py-0.5 cursor-pointer"
      >
        {tags.length === 0 ? (
          <span className="text-[11px] text-muted">—</span>
        ) : (
          <div className="flex gap-1 flex-wrap">
            {tags.slice(0, 3).map((t) => (
              <span
                key={t.id}
                className="text-[10px] px-1.5 py-0.5 rounded font-medium"
                style={{ backgroundColor: `${t.color}20`, color: t.color }}
              >
                {t.name}
              </span>
            ))}
            {tags.length > 3 && <span className="text-[10px] text-muted">+{tags.length - 3}</span>}
          </div>
        )}
      </button>
      <DropdownPopover
        triggerRef={triggerRef}
        open={open}
        onClose={() => setOpen(false)}
        minWidth={200}
      >
        {allTags.length === 0 ? (
          <p className="px-3 py-2 text-xs text-muted">No tags yet</p>
        ) : (
          allTags.map((t) => {
            const checked = tags.some((x) => x.id === t.id)
            return (
              <label
                key={t.id}
                className="flex items-center gap-2 px-3 py-1.5 text-xs hover:bg-warm transition-colors cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggle(t.id)}
                  className="cursor-pointer"
                />
                <span
                  className="inline-block w-2 h-2 rounded-full"
                  style={{ backgroundColor: t.color }}
                />
                {t.name}
              </label>
            )
          })
        )}
      </DropdownPopover>
    </>
  )
}
