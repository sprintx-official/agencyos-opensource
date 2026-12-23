import { useChatStore, type ChatUser } from '@/shared/lib/chat-store'
import { useShallow } from 'zustand/react/shallow'

interface TypingIndicatorProps {
  members: Array<{ user: ChatUser; isOnline?: boolean }>
  ghaziTyping?: boolean
}

export function TypingIndicator({ members, ghaziTyping }: TypingIndicatorProps) {
  const typingUserIds = useChatStore(useShallow((s) => Object.keys(s.typingUsers)))

  const names = typingUserIds
    .map((id) => {
      const member = members.find((m) => m.user.id === id)
      return member ? member.user.firstName : null
    })
    .filter(Boolean)

  if (ghaziTyping && !names.includes('Ghazi')) names.push('Ghazi')

  let text = ''
  if (names.length === 1) text = names[0] === 'Ghazi' ? 'Ghazi is typing…' : `${names[0]} is typing`
  else if (names.length === 2) text = `${names[0]} and ${names[1]} are typing`
  else if (names.length > 2) text = 'Several people are typing'

  if (!text) return null

  return (
    <div className="px-5 h-7 text-[11px] text-muted flex items-center gap-2">
      <span className="flex gap-[3px]">
        <span className="w-1 h-1 rounded-full bg-muted/60 animate-bounce [animation-delay:0ms]" />
        <span className="w-1 h-1 rounded-full bg-muted/60 animate-bounce [animation-delay:150ms]" />
        <span className="w-1 h-1 rounded-full bg-muted/60 animate-bounce [animation-delay:300ms]" />
      </span>
      <span>{text}</span>
    </div>
  )
}
