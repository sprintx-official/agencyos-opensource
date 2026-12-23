import { useEffect } from 'react'
import { useSearchParams } from 'react-router'
import { toast } from 'sonner'

const RETURNS = [
  {
    param: 'teams',
    connected: 'Microsoft Teams connected',
    failed: 'Microsoft Teams connection failed. Check consent and try again.',
    extraParams: [],
  },
  {
    param: 'github',
    connected: 'GitHub account connected',
    failed: 'GitHub authorization failed',
    extraParams: ['reason'],
  },
]

export function useOauthReturnToasts() {
  const [searchParams, setSearchParams] = useSearchParams()
  useEffect(() => {
    const next = new URLSearchParams(searchParams)
    let changed = false
    for (const { param, connected, failed, extraParams } of RETURNS) {
      const value = next.get(param)
      if (!value) continue
      if (value === 'connected') toast.success(connected)
      if (value === 'failed') toast.error(failed)
      next.delete(param)
      for (const extra of extraParams) next.delete(extra)
      changed = true
    }
    if (!changed) return
    next.set('section', 'integrations')
    setSearchParams(next, { replace: true })
  }, [searchParams, setSearchParams])
}
