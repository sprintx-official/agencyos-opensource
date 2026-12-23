import type { ReactNode, SVGProps } from 'react'

export function NavIcon(props: SVGProps<SVGSVGElement> & { children: ReactNode }) {
  return (
    <svg
      className="w-4 h-4 flex-shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      viewBox="0 0 24 24"
      {...props}
    />
  )
}
