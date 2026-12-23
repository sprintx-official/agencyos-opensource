import type { ImportState, ImportAction } from '../types'

interface NoiseBannerProps {
  noise: ImportState['noise']
  noiseOpen: boolean
  dispatch: React.Dispatch<ImportAction>
}

export function NoiseBanner({ noise, noiseOpen, dispatch }: NoiseBannerProps) {
  if (noise.count === 0) return null
  return (
    <div className="bg-white border border-border rounded-xl overflow-hidden">
      <button
        type="button"
        onClick={() => dispatch({ type: 'TOGGLE_NOISE' })}
        className="w-full flex items-center justify-between px-5 py-3 hover:bg-warm/40 transition-colors"
      >
        <span className="text-sm text-muted">
          <span className="font-medium text-ink">{noise.count}</span> lines stripped
        </span>
        <svg
          className={`w-4 h-4 text-muted transition-transform ${noiseOpen ? 'rotate-180' : ''}`}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          viewBox="0 0 24 24"
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>
      {noiseOpen && (
        <div className="border-t border-border px-5 py-3 max-h-40 overflow-y-auto">
          {noise.lines.map((line, i) => (
            <p key={i} className="text-xs text-muted font-mono leading-relaxed">
              {line}
            </p>
          ))}
        </div>
      )}
    </div>
  )
}
