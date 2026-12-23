import { useEffect, useRef } from 'react'
import { useNavigate, useParams } from 'react-router'
import { Spinner } from '@/shared/components/spinner'
import { toast } from 'sonner'
import { useAuthStore } from '@/shared/lib/auth'
import { useFindOrCreateDm } from './api/dms'

export function DmRedirector() {
  const { userId } = useParams<{ userId: string }>()
  const navigate = useNavigate()
  const meId = useAuthStore((s) => s.user?.id)
  const findOrCreate = useFindOrCreateDm()
  const startedFor = useRef<string | null>(null)

  useEffect(() => {
    if (!userId || startedFor.current === userId) return
    if (userId === meId) {
      navigate('/conversations', { replace: true })
      return
    }
    startedFor.current = userId
    findOrCreate.mutate(userId, {
      onSuccess: (dm) => navigate(`/conversations/${dm.id}`, { replace: true }),
      onError: () => {
        toast.error('Could not open direct message')
        navigate('/conversations', { replace: true })
      },
    })
  }, [userId, meId, findOrCreate, navigate])

  return (
    <div className="flex items-center justify-center h-full">
      <Spinner />
    </div>
  )
}
