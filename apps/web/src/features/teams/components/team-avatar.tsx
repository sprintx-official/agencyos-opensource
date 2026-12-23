import { cn, getAvatarColor, getInitials } from '@/shared/lib/utils'

type Size = 'xs' | 'sm' | 'md' | 'lg'

const SIZE_CLASSES: Record<Size, string> = {
  xs: 'w-4 h-4 text-[6px]',
  sm: 'w-6 h-6 text-[9px]',
  md: 'w-8 h-8 text-xs',
  lg: 'w-10 h-10 text-sm',
}

interface TeamAvatarProps {
  name: string
  size?: Size
  className?: string
}

export function TeamAvatar({ name, size = 'md', className }: TeamAvatarProps) {
  return (
    <div
      className={cn(
        'rounded-lg flex-shrink-0 flex items-center justify-center font-semibold select-none',
        SIZE_CLASSES[size],
        getAvatarColor(name),
        className,
      )}
      title={name}
    >
      {getInitials(name)}
    </div>
  )
}
