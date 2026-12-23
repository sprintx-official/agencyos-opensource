import { useEffect, useState } from 'react'
import type { ChatUser } from '@/shared/lib/chat-store'
import { Modal } from '@/shared/components/modal'
import { ComposerPicker, type PickerItem, type PickerTab } from './composer-picker'

interface Props {
  open: boolean
  onClose: () => void
  projectId?: string
  members: Array<{ user: ChatUser; isOnline?: boolean }>
  initialTab: 'files' | 'docs'
  onSelect: (item: PickerItem) => void
}

export function ComposerPickerModal({
  open,
  onClose,
  projectId,
  members,
  initialTab,
  onSelect,
}: Props) {
  const [tab, setTab] = useState<PickerTab>(initialTab)
  const [query, setQuery] = useState('')

  useEffect(() => {
    if (open) {
      setTab(initialTab)
      setQuery('')
    }
  }, [open, initialTab])

  return (
    <Modal open={open} onClose={onClose}>
      <div className="bg-white border border-border rounded-2xl shadow-lg max-w-md w-full mx-4 flex flex-col overflow-hidden modal-panel">
        <input
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={`Search ${tab === 'files' ? 'files' : 'docs'}…`}
          className="w-full px-3 py-2 text-[13px] border-b border-border focus:outline-none"
        />
        <ComposerPicker
          projectId={projectId}
          members={members}
          tab={tab}
          query={query}
          onTabChange={setTab}
          onSelect={(item) => {
            onSelect(item)
            onClose()
          }}
          onClose={onClose}
          variant="modal"
        />
      </div>
    </Modal>
  )
}
