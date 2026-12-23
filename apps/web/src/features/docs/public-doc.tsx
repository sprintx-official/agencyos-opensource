import { useState } from 'react'
import { useParams } from 'react-router'
import './components/tiptap-styles.css'
import { useQuery } from '@tanstack/react-query'
import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Link from '@tiptap/extension-link'
import Highlight from '@tiptap/extension-highlight'
import TaskList from '@tiptap/extension-task-list'
import TaskItem from '@tiptap/extension-task-item'
import { Table } from '@tiptap/extension-table'
import TableRow from '@tiptap/extension-table-row'
import TableCell from '@tiptap/extension-table-cell'
import TableHeader from '@tiptap/extension-table-header'
import { Banner } from './extensions/banner-extension'
import { DocImage } from './extensions/doc-image'
import { DocumentBlocks } from './extensions/document-blocks'
import axios from 'axios'
import { timeAgo } from '@/shared/lib/utils'
import { API_BASE_URL } from '@/shared/lib/api'

const publicApi = axios.create({ baseURL: API_BASE_URL })

export function PublicDoc() {
  const { slug } = useParams<{ slug: string }>()
  const [password, setPassword] = useState('')
  const [passwordError, setPasswordError] = useState<string | null>(null)
  const [submittedPassword, setSubmittedPassword] = useState<string | undefined>(undefined)

  const { data, error, isLoading, refetch } = useQuery({
    queryKey: ['public-doc', slug, submittedPassword],
    queryFn: () =>
      publicApi
        .post(`/public/docs/${slug}`, {
          password: submittedPassword || undefined,
        })
        .then((r) => r.data.data),
    retry: false,
  })

  const editor = useEditor(
    {
      extensions: [
        StarterKit,
        Link.configure({ openOnClick: true }),
        Highlight,
        TaskList,
        TaskItem.configure({ nested: true }),
        Table.configure({ resizable: false }),
        TableRow,
        TableHeader,
        TableCell,
        DocImage.configure({
          inline: false,
          allowBase64: false,
          HTMLAttributes: { class: 'rounded-md max-w-full my-2' },
        }),
        Banner,
        ...DocumentBlocks,
      ],
      content: data?.content ?? '',
      editable: false,
    },
    [data?.content],
  )

  const status = (error as { response?: { status?: number } } | null)?.response?.status

  if (isLoading) {
    return (
      <div
        className="flex items-center justify-center min-h-screen"
        style={{ background: '#FAFAF8' }}
      >
        <div className="animate-spin h-6 w-6 border-2 border-[#1A1A18] border-t-transparent rounded-full" />
      </div>
    )
  }

  if (status === 404) {
    return (
      <div
        className="flex flex-col items-center justify-center min-h-screen gap-3"
        style={{ background: '#FAFAF8', color: '#1A1A18' }}
      >
        <p className="text-lg font-medium">Doc not found</p>
        <p className="text-sm" style={{ color: '#8C8C86' }}>
          This link may have expired or never existed.
        </p>
      </div>
    )
  }

  if (status === 401 || (!data && error)) {
    const isWrongPassword = submittedPassword !== undefined

    return (
      <div
        className="flex flex-col items-center justify-center min-h-screen px-4"
        style={{ background: '#FAFAF8' }}
      >
        <div
          className="w-full max-w-sm rounded-xl p-8 flex flex-col gap-5"
          style={{ background: '#fff', border: '1px solid #E8E8E4' }}
        >
          <div>
            <p className="text-base font-medium" style={{ color: '#1A1A18' }}>
              Password required
            </p>
            <p className="text-sm mt-1" style={{ color: '#8C8C86' }}>
              This doc is password-protected. Enter the password to view it.
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (!password.trim()) return
              setPasswordError(null)
              setSubmittedPassword(password.trim())
              if (isWrongPassword) refetch()
            }}
            className="flex flex-col gap-3"
          >
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              autoFocus
              className="w-full rounded-lg px-3 py-2 text-sm outline-none"
              style={{ border: '1px solid #E8E8E4', background: '#FAFAF8', color: '#1A1A18' }}
            />
            {(passwordError || isWrongPassword) && (
              <p className="text-xs" style={{ color: '#DC2626' }}>
                {passwordError ?? 'Incorrect password. Try again.'}
              </p>
            )}
            <button
              type="submit"
              className="rounded-lg px-4 py-2 text-sm font-medium transition-opacity hover:opacity-80"
              style={{ background: '#1A1A18', color: '#FAFAF8' }}
            >
              View doc
            </button>
          </form>
        </div>

        <p className="mt-8 text-xs" style={{ color: '#8C8C86' }}>
          Shared via AgencyOS
        </p>
      </div>
    )
  }

  return (
    <div className="min-h-screen" style={{ background: '#FAFAF8', color: '#1A1A18' }}>
      <div
        className="sticky top-0 z-10"
        style={{
          background: '#FAFAF8',
          borderBottom: '1px solid #E8E8E4',
        }}
      >
        <div className="max-w-[768px] mx-auto px-6 py-5">
          <h1 className="document-title">{data?.title || 'Untitled Doc'}</h1>
          {data?.updatedAt && (
            <p className="mt-1 text-sm" style={{ color: '#8C8C86' }}>
              Last updated {timeAgo(data.updatedAt)}
            </p>
          )}
        </div>
      </div>

      <div className="max-w-[768px] mx-auto px-6 pt-10 pb-16">
        <div className="tiptap-editor">
          <EditorContent editor={editor} />
        </div>

        {data?.children && data.children.length > 0 && (
          <div className="mt-10 pt-6" style={{ borderTop: '1px solid #E8E8E4' }}>
            <p className="text-sm font-medium mb-3" style={{ color: '#8C8C86' }}>
              Sub-pages
            </p>
            <div className="flex flex-col gap-2">
              {data.children.map(
                (child: { id: string; title: string; publicSlug: string | null }) =>
                  child.publicSlug ? (
                    <a
                      key={child.id}
                      href={`/docs/public/${child.publicSlug}`}
                      className="flex items-center gap-2 text-sm px-4 py-3 rounded-lg transition-colors hover:bg-[#F5F0EB]"
                      style={{ color: '#1A1A18', border: '1px solid #E8E8E4' }}
                    >
                      <svg
                        className="w-4 h-4 flex-shrink-0"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.7"
                        viewBox="0 0 24 24"
                      >
                        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6Z" />
                        <polyline points="14 2 14 8 20 8" />
                      </svg>
                      <span>{child.title}</span>
                    </a>
                  ) : (
                    <span
                      key={child.id}
                      className="flex items-center gap-2 text-sm px-4 py-3 rounded-lg"
                      style={{ color: '#8C8C86', border: '1px solid #E8E8E4' }}
                    >
                      <svg
                        className="w-4 h-4 flex-shrink-0"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.7"
                        viewBox="0 0 24 24"
                      >
                        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6Z" />
                        <polyline points="14 2 14 8 20 8" />
                      </svg>
                      <span>{child.title} (Private)</span>
                    </span>
                  ),
              )}
            </div>
          </div>
        )}

        <div className="mt-16 pt-6" style={{ borderTop: '1px solid #E8E8E4' }}>
          <p className="text-center text-xs" style={{ color: '#8C8C86' }}>
            Shared via AgencyOS
          </p>
        </div>
      </div>
    </div>
  )
}
