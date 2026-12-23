import { useCallback } from 'react'
import { useSearchParams } from 'react-router'
import { chatViewsForScope, resolveChatView, type ChatView, type ChatViewScope } from './chat-views'

interface UseChatViewOptions {
  enabled?: boolean
  isProjectMode: boolean
  isDmMode: boolean
  isSelfMode?: boolean
  paramKey?: string
  beforeChange?: () => void
}

export function useChatView({
  enabled,
  isProjectMode,
  isDmMode,
  isSelfMode,
  paramKey = 'view',
  beforeChange,
}: UseChatViewOptions) {
  const [searchParams, setSearchParams] = useSearchParams()

  const scope: ChatViewScope = !enabled
    ? 'none'
    : isProjectMode
      ? 'project'
      : isDmMode
        ? 'dm'
        : isSelfMode
          ? 'self'
          : 'none'

  const views = chatViewsForScope(scope)
  const activeView = resolveChatView(searchParams.get(paramKey), scope)

  const setActiveView = useCallback(
    (next: ChatView) => {
      beforeChange?.()
      setSearchParams(
        (prev) => {
          const params = new URLSearchParams(prev)
          if (next === 'chat') {
            params.delete(paramKey)
          } else {
            params.set(paramKey, next)
          }
          return params
        },
        { replace: true },
      )
    },
    [beforeChange, paramKey, setSearchParams],
  )

  return { views, activeView, setActiveView }
}
