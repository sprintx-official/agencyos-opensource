import { useCallback, useState } from 'react'

export function useChatPanelState(setThreadParentId: (next: string | null) => void) {
  const [showSearch, setShowSearch] = useState(false)
  const [showPinned, setShowPinned] = useState(false)
  const [showAddMember, setShowAddMember] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const closeSidePanels = useCallback(() => {
    setThreadParentId(null)
    setShowPinned(false)
    setShowSearch(false)
    setShowSettings(false)
  }, [setThreadParentId])
  const openMembers = useCallback(() => {
    setShowSettings(false)
    setShowAddMember(true)
  }, [])

  return {
    showSearch,
    setShowSearch,
    showPinned,
    setShowPinned,
    showAddMember,
    setShowAddMember,
    openMembers,
    showSettings,
    setShowSettings,
    closeSidePanels,
  }
}
