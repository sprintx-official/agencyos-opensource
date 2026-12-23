import { useEffect, type RefObject } from 'react'

export function useMentionGlow(
  ref: RefObject<HTMLElement | null>,
  mentions: string[] | undefined,
  currentUserId: string | undefined,
): void {
  const isMentioned = !!currentUserId && Array.isArray(mentions) && mentions.includes(currentUserId)
  useEffect(() => {
    if (!isMentioned) return
    const el = ref.current
    if (!el) return
    let timer: number | undefined
    const obs = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            el.classList.add('mention-landed')
            timer = window.setTimeout(() => el.classList.remove('mention-landed'), 1300)
            obs.disconnect()
            return
          }
        }
      },
      { threshold: 0.5 },
    )
    obs.observe(el)
    return () => {
      obs.disconnect()
      if (timer !== undefined) window.clearTimeout(timer)
    }
  }, [ref, isMentioned])
}
