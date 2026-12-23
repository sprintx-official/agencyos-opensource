import { useRef } from 'react'
import { Camera } from 'lucide-react'
import { PHOTO_ACCEPT, usePhotoActions, type ConversationPhoto } from '../../api/photos'
import { PhotoTile } from '../photo-tile'

export function ConversationPhotoRow({ photo }: { photo: ConversationPhoto }) {
  const input = useRef<HTMLInputElement>(null)
  const actions = usePhotoActions(photo)
  const label = photo.kind === 'project' ? 'Project photo' : 'Channel photo'

  return (
    <section className="flex items-center gap-4">
      <PhotoTile
        src={photo.avatarUrl}
        alt={label}
        className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-warm text-muted"
      >
        <Camera size={20} aria-hidden="true" />
      </PhotoTile>
      <div className="min-w-0 flex-1">
        <h3 className="text-sm font-semibold text-ink">Photo</h3>
        <p className="text-xs text-muted">
          {photo.kind === 'project'
            ? 'Shown for the project and its chat'
            : 'Shown in chat lists and the header'}
        </p>
        {photo.canChange && (
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              disabled={actions.busy}
              onClick={() => input.current?.click()}
              className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-ink hover:bg-warm disabled:opacity-50"
            >
              Change photo
            </button>
            {photo.avatarUrl && (
              <button
                type="button"
                disabled={actions.busy}
                onClick={actions.remove}
                className="rounded-lg px-3 py-1.5 text-xs text-muted hover:bg-warm hover:text-ink disabled:opacity-50"
              >
                Remove photo
              </button>
            )}
            <input
              ref={input}
              type="file"
              accept={PHOTO_ACCEPT}
              hidden
              onChange={(event) => {
                const file = event.target.files?.[0]
                event.target.value = ''
                if (file) actions.upload(file)
              }}
            />
          </div>
        )}
      </div>
    </section>
  )
}
