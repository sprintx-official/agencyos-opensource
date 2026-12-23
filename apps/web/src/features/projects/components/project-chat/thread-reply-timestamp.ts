function isSameDay(left: Date, right: Date) {
  return (
    left.getFullYear() === right.getFullYear() &&
    left.getMonth() === right.getMonth() &&
    left.getDate() === right.getDate()
  )
}

export function formatThreadReplyTimestamp(replyCount: number, sentAt: string, now = new Date()) {
  const date = new Date(sentAt)
  if (Number.isNaN(date.getTime())) return ''

  const time = date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
  if (isSameDay(date, now)) {
    return replyCount === 1 ? `Today at ${time}` : `Last reply today at ${time}`
  }

  const yesterday = new Date(now)
  yesterday.setDate(yesterday.getDate() - 1)
  if (isSameDay(date, yesterday)) {
    return replyCount === 1 ? `Yesterday at ${time}` : `Last reply yesterday at ${time}`
  }

  const day = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  return replyCount === 1 ? `${day} at ${time}` : `Last reply ${day} at ${time}`
}
