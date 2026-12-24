import { DateInput } from '@/shared/components/date-time-picker/date-input'
import { useState, useMemo } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { inputClass } from '@/shared/lib/constants'
import { formatHoursDuration } from '@/shared/lib/format'
import { Money } from '@/shared/components/money'
import {
  useCreateTimeEntry,
  useDeleteTimeEntry,
  type TimeEntryInfo,
  useTimeEntries,
  useUpdateTimeEntry,
} from '../api/time-entries'

interface TimeEntrySectionProps {
  projectId: string
  deliverableId: string
  hourlyRate: number
}

function getMonday(): Date {
  const now = new Date()
  const day = now.getUTCDay()
  const diff = day === 0 ? 6 : day - 1
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - diff))
}

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export function TimeEntrySection({ projectId, deliverableId, hourlyRate }: TimeEntrySectionProps) {
  const queryClient = useQueryClient()
  const [showForm, setShowForm] = useState(false)
  const [date, setDate] = useState('')
  const [hours, setHours] = useState('')
  const [description, setDescription] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editHours, setEditHours] = useState('')
  const [editDate, setEditDate] = useState('')
  const [editDescription, setEditDescription] = useState('')

  const { data } = useTimeEntries(projectId, deliverableId)

  const entries = useMemo(() => data?.data || [], [data])

  const { totalHours, hoursThisWeek, totalEarned } = useMemo(() => {
    const monday = getMonday()
    let total = 0
    let thisWeek = 0
    for (const entry of entries) {
      const h = Number(entry.hours)
      total += h
      if (new Date(entry.date) >= monday) thisWeek += h
    }
    return {
      totalHours: total,
      hoursThisWeek: thisWeek,
      totalEarned: hourlyRate * total,
    }
  }, [entries, hourlyRate])

  const createMutation = useCreateTimeEntry(projectId, deliverableId, {
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['time-entries', deliverableId] })
      queryClient.invalidateQueries({ queryKey: ['deliverable', deliverableId] })
      toast.success('Time entry logged')
      setDate('')
      setHours('')
      setDescription('')
      setShowForm(false)
    },
    onError: () => toast.error('Failed to log time entry'),
  })

  const updateMutation = useUpdateTimeEntry(projectId, deliverableId, {
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['time-entries', deliverableId] })
      queryClient.invalidateQueries({ queryKey: ['deliverable', deliverableId] })
      toast.success('Time entry updated')
      setEditingId(null)
    },
    onError: () => toast.error('Failed to update time entry'),
  })

  const deleteMutation = useDeleteTimeEntry(projectId, deliverableId, {
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['time-entries', deliverableId] })
      queryClient.invalidateQueries({ queryKey: ['deliverable', deliverableId] })
      toast.success('Time entry deleted')
    },
    onError: () => toast.error('Failed to delete time entry'),
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!hours || !date) return
    createMutation.mutate({ hours: Number(hours), date, description })
  }

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingId || !editHours || !editDate) return
    updateMutation.mutate({
      id: editingId,
      body: { hours: Number(editHours), date: editDate, description: editDescription },
    })
  }

  const startEdit = (entry: TimeEntryInfo) => {
    setEditingId(entry.id)
    setEditHours(String(entry.hours))
    setEditDate(entry.date.split('T')[0])
    setEditDescription(entry.description || '')
  }

  return (
    <div className="bg-white border border-border rounded-xl">
      <div className="flex items-center justify-between px-5 py-4 border-b border-border">
        <h3 className="text-xl" style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}>
          Time Entries
        </h3>
        <button
          data-manage="projects"
          onClick={() => setShowForm(!showForm)}
          className="text-xs text-muted hover:text-ink transition-colors flex items-center gap-1"
        >
          <svg
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
          Log Hours
        </button>
      </div>

      <div
        className={`grid ${hourlyRate > 0 ? 'grid-cols-3' : 'grid-cols-2'} divide-x divide-border border-b border-border`}
      >
        <div className="px-4 py-3 text-center">
          <p className="text-lg font-semibold">{formatHoursDuration(totalHours)}</p>
          <p className="text-[10px] text-muted uppercase tracking-wider">Total Hours</p>
        </div>
        <div className="px-4 py-3 text-center">
          <p className="text-lg font-semibold">{formatHoursDuration(hoursThisWeek)}</p>
          <p className="text-[10px] text-muted uppercase tracking-wider">This Week</p>
        </div>
        {hourlyRate > 0 && (
          <div className="px-4 py-3 text-center">
            <p className="text-lg font-semibold">
              <Money amount={totalEarned} />
            </p>
            <p className="text-[10px] text-muted uppercase tracking-wider">Total Earned</p>
          </div>
        )}
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="px-5 py-3 border-b border-border bg-warm/50">
          <div className="grid grid-cols-2 gap-2 mb-2">
            <DateInput
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className={inputClass}
              required
            />
            <input
              type="number"
              value={hours}
              onChange={(e) => setHours(e.target.value)}
              placeholder="Hours"
              step="0.25"
              min="0"
              className={inputClass}
              required
            />
          </div>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Description (optional)"
            className={inputClass + ' mb-2'}
          />
          <div className="flex items-center gap-2 justify-end">
            <button
              type="button"
              onClick={() => {
                setShowForm(false)
                setDate('')
                setHours('')
                setDescription('')
              }}
              className="text-xs text-muted hover:text-ink px-3 py-1.5 rounded-lg hover:bg-white transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="text-xs bg-ink text-surface font-medium px-3 py-1.5 rounded-lg hover:bg-accent transition-colors disabled:opacity-50"
            >
              {createMutation.isPending ? 'Logging...' : 'Submit'}
            </button>
          </div>
        </form>
      )}

      {entries.length === 0 ? (
        <div className="px-5 py-8 text-center">
          <p className="text-muted text-sm">No time entries yet</p>
        </div>
      ) : (
        <div className="divide-y divide-border">
          {entries.map((entry) => (
            <div key={entry.id} className="group">
              {editingId === entry.id ? (
                <form onSubmit={handleEditSubmit} className="px-5 py-3 bg-warm/50">
                  <div className="grid grid-cols-2 gap-2 mb-2">
                    <DateInput
                      type="date"
                      value={editDate}
                      onChange={(e) => setEditDate(e.target.value)}
                      className={inputClass}
                      required
                    />
                    <input
                      type="number"
                      value={editHours}
                      onChange={(e) => setEditHours(e.target.value)}
                      placeholder="Hours"
                      step="0.25"
                      min="0"
                      className={inputClass}
                      required
                    />
                  </div>
                  <input
                    type="text"
                    value={editDescription}
                    onChange={(e) => setEditDescription(e.target.value)}
                    placeholder="Description (optional)"
                    className={inputClass + ' mb-2'}
                  />
                  <div className="flex items-center gap-2 justify-end">
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="text-xs text-muted hover:text-ink px-3 py-1.5 rounded-lg hover:bg-white transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={updateMutation.isPending}
                      className="text-xs bg-ink text-surface font-medium px-3 py-1.5 rounded-lg hover:bg-accent transition-colors disabled:opacity-50"
                    >
                      {updateMutation.isPending ? 'Saving...' : 'Save'}
                    </button>
                  </div>
                </form>
              ) : (
                <div className="px-5 py-3 flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium">
                        {formatHoursDuration(Number(entry.hours))}
                      </span>
                      <span className="text-xs text-muted">{formatDate(entry.date)}</span>
                    </div>
                    {entry.description && (
                      <p className="text-xs text-muted mt-0.5 truncate">{entry.description}</p>
                    )}
                    <span className="text-[10px] text-muted">
                      {entry.user.firstName} {entry.user.lastName}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                    <button
                      data-manage="projects"
                      onClick={() => startEdit(entry)}
                      className="text-muted hover:text-ink p-1 transition-colors"
                      title="Edit"
                    >
                      <svg
                        width="13"
                        height="13"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                        <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                      </svg>
                    </button>
                    <button
                      data-manage="projects"
                      onClick={() => deleteMutation.mutate(entry.id)}
                      disabled={deleteMutation.isPending}
                      className="text-muted hover:text-tag-red-text p-1 transition-colors disabled:opacity-50"
                      title="Delete"
                    >
                      <svg
                        width="13"
                        height="13"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <polyline points="3 6 5 6 21 6" />
                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                      </svg>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
