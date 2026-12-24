import { useRef } from 'react'
import { toast } from 'sonner'
import { useAuthStore } from '@/shared/lib/auth'
import { useRemoveAvatar, useUploadAvatar } from '../hooks/use-profile'
import { roleBadge } from '@/shared/lib/constants'
import { UserAvatar } from '@/shared/components/user-avatar'

interface Profile {
  firstName?: string
  lastName?: string
  email?: string
  avatarUrl?: string | null
}

interface ProfileCardProps {
  profile: Profile
}

export function ProfileCard({ profile }: ProfileCardProps) {
  const user = useAuthStore((s) => s.user)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const fullName = user ? `${user.firstName} ${user.lastName}` : ''
  const badge = roleBadge[user?.role || 'BUILDER']

  const avatarUploadMutation = useUploadAvatar(user?.id)
  const avatarRemoveMutation = useRemoveAvatar(user?.id)

  function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image must be under 5MB')
      return
    }
    avatarUploadMutation.mutate(file)
    e.target.value = ''
  }

  return (
    <div className="bg-white border border-border rounded-xl px-6 py-5">
      <div className="flex items-center gap-5">
        <div className="relative group flex-shrink-0">
          <UserAvatar name={fullName} src={profile?.avatarUrl} size="xl" />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="absolute inset-0 rounded-lg bg-black/0 group-hover:bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all cursor-pointer"
          >
            <svg
              className="w-4 h-4 text-white"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >
              <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
              <circle cx="12" cy="13" r="4" />
            </svg>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={handleAvatarChange}
          />
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2.5">
            <h2 className="text-base font-semibold text-ink truncate">
              {profile?.firstName} {profile?.lastName}
            </h2>
            <span
              title={user?.accessRole?.name}
              className={`inline-block max-w-40 truncate px-2 py-0.5 rounded-full text-[11px] font-medium ${badge?.bg} ${badge?.text} flex-shrink-0`}
            >
              {user?.accessRole?.name ?? badge?.label}
            </span>
          </div>
          <p className="text-sm text-muted mt-0.5 truncate">{profile?.email}</p>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={avatarUploadMutation.isPending}
            className="text-xs font-medium text-ink px-3 py-1.5 rounded-lg border border-border hover:bg-warm transition-colors disabled:opacity-50"
          >
            {avatarUploadMutation.isPending ? 'Uploading...' : 'Change Photo'}
          </button>
          {profile?.avatarUrl && (
            <button
              type="button"
              onClick={() => avatarRemoveMutation.mutate()}
              disabled={avatarRemoveMutation.isPending}
              className="text-xs text-muted px-3 py-1.5 rounded-lg border border-border hover:border-destructive hover:text-destructive transition-colors disabled:opacity-50"
            >
              Remove
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
