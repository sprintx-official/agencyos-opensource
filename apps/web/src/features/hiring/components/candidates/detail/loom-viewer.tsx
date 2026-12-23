import LoomPlayer from 'react-loom-player'

interface Props {
  loomLink: string
}

export function LoomViewer({ loomLink }: Props) {
  return (
    <div className="flex h-full items-center justify-center overflow-auto p-4">
      <div className="mx-auto w-full max-w-4xl [&_iframe]:w-full [&_iframe]:max-w-full [&_iframe]:rounded-lg">
        <LoomPlayer src={loomLink} />
      </div>
    </div>
  )
}
