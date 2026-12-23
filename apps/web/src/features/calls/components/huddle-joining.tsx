import { Headphones } from 'lucide-react'

export function HuddleJoining({ label = 'Joining huddle…' }: { label?: string }) {
  return (
    <div className="flex h-screen w-screen flex-col items-center justify-center gap-5 bg-[#18181b]">
      <div className="relative flex h-20 w-20 items-center justify-center">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500/20" />
        <span className="absolute inline-flex h-14 w-14 rounded-full bg-red-500/10" />
        <span className="relative flex h-14 w-14 items-center justify-center rounded-full bg-red-500/15 text-red-400">
          <Headphones className="h-6 w-6" />
        </span>
      </div>

      <div className="flex flex-col items-center gap-2">
        <p className="text-sm font-medium text-white/80">{label}</p>
        <div className="flex items-center gap-1">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className="h-1.5 w-1.5 animate-bounce rounded-full bg-white/40"
              style={{ animationDelay: `${i * 150}ms` }}
            />
          ))}
        </div>
      </div>
    </div>
  )
}
