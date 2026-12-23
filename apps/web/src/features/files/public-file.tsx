import { useState } from 'react'
import { useParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { filesApi } from './api/files-api'
import { formatFileSize, formatDate, getFileTypeLabel } from './types'

export function PublicFile() {
  const { slug } = useParams<{ slug: string }>()
  const [password, setPassword] = useState('')
  const [submittedPassword, setSubmittedPassword] = useState<string | undefined>(undefined)
  const [downloading, setDownloading] = useState(false)

  const { data, error, isLoading, refetch } = useQuery({
    queryKey: ['public-file', slug, submittedPassword],
    queryFn: () => filesApi.getPublicFile(slug!, submittedPassword),
    retry: false,
    enabled: !!slug,
  })

  const status = (error as { response?: { status?: number } } | null)?.response?.status

  async function handleDownload() {
    if (!slug) return
    setDownloading(true)
    try {
      const res = await filesApi.getPublicFileDownload(slug, submittedPassword)
      window.open(res.downloadUrl, '_blank')
    } finally {
      setDownloading(false)
    }
  }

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
        <p className="text-lg font-medium">File not found</p>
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
              This file is password-protected. Enter the password to continue.
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (!password.trim()) return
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
            {isWrongPassword && (
              <p className="text-xs" style={{ color: '#DC2626' }}>
                Incorrect password. Try again.
              </p>
            )}
            <button
              type="submit"
              className="rounded-lg px-4 py-2 text-sm font-medium transition-opacity hover:opacity-80"
              style={{ background: '#1A1A18', color: '#FAFAF8' }}
            >
              View file
            </button>
          </form>
        </div>

        <p className="mt-8 text-xs" style={{ color: '#8C8C86' }}>
          Shared via AgencyOS
        </p>
      </div>
    )
  }

  if (!data) return null

  return (
    <div className="min-h-screen py-16" style={{ background: '#FAFAF8', color: '#1A1A18' }}>
      <div className="max-w-[640px] mx-auto px-6">
        <h1
          className="text-[36px] leading-tight"
          style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
        >
          {data.fileName}
        </h1>

        <div className="mt-4 flex items-center gap-4 text-sm" style={{ color: '#8C8C86' }}>
          <span>{getFileTypeLabel(data.fileType)}</span>
          <span>·</span>
          <span>{formatFileSize(data.fileSize)}</span>
          <span>·</span>
          <span>{formatDate(data.createdAt)}</span>
        </div>

        <div
          className="mt-10 rounded-xl p-10 flex flex-col items-center gap-4"
          style={{ background: '#fff', border: '1px solid #E8E8E4' }}
        >
          <svg
            className="w-12 h-12"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            viewBox="0 0 24 24"
            style={{ color: '#8C8C86' }}
          >
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6Z" />
            <polyline points="14 2 14 8 20 8" />
          </svg>
          <button
            onClick={handleDownload}
            disabled={downloading}
            className="rounded-lg px-5 py-2.5 text-sm font-medium transition-opacity hover:opacity-80 disabled:opacity-50"
            style={{ background: '#1A1A18', color: '#FAFAF8' }}
          >
            {downloading ? 'Preparing...' : 'Download'}
          </button>
        </div>

        <div className="mt-16 pt-6" style={{ borderTop: '1px solid #E8E8E4' }}>
          <p className="text-center text-xs" style={{ color: '#8C8C86' }}>
            Shared via AgencyOS
          </p>
        </div>
      </div>
    </div>
  )
}
