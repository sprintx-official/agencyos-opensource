import { useEffect, useState } from 'react'

let emojiData: unknown = null
let emojiDataPromise: Promise<unknown> | null = null

export function useEmojiData() {
  const [data, setData] = useState(emojiData)
  useEffect(() => {
    if (data) return
    emojiDataPromise ??= import('@emoji-mart/data').then((m) => (emojiData = m.default))
    void emojiDataPromise.then(setData)
  }, [data])
  return data
}
