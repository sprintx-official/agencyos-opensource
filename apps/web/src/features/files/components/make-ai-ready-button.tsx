import { useEffect, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { cn } from '@/shared/lib/utils'
import { makeProjectAiReady } from '@/features/file-intelligence/api'

interface Props {
  projectId: string
}

export function MakeAiReadyButton({ projectId }: Props) {
  const qc = useQueryClient()
  const [confirm, setConfirm] = useState(false)

  const mutation = useMutation({
    mutationFn: () => makeProjectAiReady(projectId),
    onSuccess: ({ queued }) => {
      toast.success(`Queued ${queued} files for extraction`)
      qc.invalidateQueries({ queryKey: ['files'] })
      setConfirm(false)
    },
    onError: (err) => {
      toast.error((err as Error).message)
      setConfirm(false)
    },
  })

  useEffect(() => {
    if (!confirm || mutation.isPending) return
    const t = setTimeout(() => setConfirm(false), 3000)
    return () => clearTimeout(t)
  }, [confirm, mutation.isPending])

  const onClick = () => {
    if (!confirm) {
      setConfirm(true)
      return
    }
    mutation.mutate()
  }

  return (
    <button
      onClick={onClick}
      disabled={mutation.isPending}
      className={cn(
        'px-3 py-1.5 text-sm border rounded-lg transition-colors',
        confirm
          ? 'border-accent text-accent hover:bg-accent/5'
          : 'border-border text-muted hover:bg-warm hover:text-ink',
        mutation.isPending && 'opacity-60 cursor-wait',
      )}
      title={
        confirm
          ? 'Click again to confirm — queues every non-extracted file'
          : 'Queue every file in this project for AI extraction'
      }
    >
      {mutation.isPending ? 'Queuing…' : confirm ? 'Click again to confirm' : 'Make all AI-ready'}
    </button>
  )
}
