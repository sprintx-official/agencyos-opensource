import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import {
  getPermission,
  requestPermission,
  type PermissionState,
} from '@/shared/lib/notification-permission'
import { subscribeToPush } from '@/shared/lib/push-subscription'

export function EnableNotificationsBanner() {
  const [permission, setPermission] = useState<PermissionState>('default')

  useEffect(() => {
    setPermission(getPermission())
  }, [])

  if (permission !== 'default') return null

  const handleEnable = async () => {
    const result = await requestPermission()
    setPermission(result)
    if (result === 'granted') {
      toast.success('Desktop notifications enabled')
      void subscribeToPush({ notifyOnError: true })
    } else if (result === 'denied') {
      toast.error('Notifications blocked. Enable them in browser settings.')
    }
  }

  return (
    <div className="flex items-start gap-2 px-3 py-2.5 bg-warm border-b border-border">
      <div className="flex-1">
        <p className="text-sm font-medium text-ink">Get desktop notifications</p>
        <p className="mt-0.5 text-xs text-muted">
          Pop-up alerts for mentions, replies, and new messages.
        </p>
      </div>
      <button
        type="button"
        onClick={handleEnable}
        className="whitespace-nowrap rounded-md bg-accent px-2.5 py-1.5 text-sm font-medium text-surface transition-colors hover:bg-accent/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1"
      >
        Enable
      </button>
    </div>
  )
}
