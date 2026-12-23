import { toast } from 'sonner'

export async function copyMessageWithFeedback(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text)
    toast.success('Message copied')
  } catch {
    toast.error('Could not copy message')
  }
}
