import type { LeaveRequestDTO } from '@agencyos/types'

export type LeaveEmailKind = 'REQUESTED' | 'APPROVED' | 'REJECTED' | 'REVOKED' | 'CANCELLED'

interface EmailRecipient {
  firstName: string
  role: string
}

const KIND_LABEL: Record<LeaveRequestDTO['kind'], string> = {
  FULL_DAY: 'Full day',
  HALF_DAY: 'Half day',
  SHORT: 'Short leave',
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function inboxUrl(recipient: EmailRecipient): string {
  const path = recipient.role === 'OWNER' ? '/leaves-admin' : '/attendance?tab=leaves'
  return `${process.env.FRONTEND_URL}${path}`
}

function dateLine(request: LeaveRequestDTO): string {
  if (request.kind === 'SHORT' && request.shortStart && request.shortEnd) {
    return `${request.startDate}, ${request.shortStart}–${request.shortEnd}`
  }
  if (request.startDate === request.endDate) return request.startDate
  return `${request.startDate} to ${request.endDate}`
}

function detailRows(request: LeaveRequestDTO): string {
  const rows: Array<[string, string]> = [
    ['Employee', request.userName],
    ['Kind', KIND_LABEL[request.kind]],
  ]
  if (request.type) rows.push(['Type', request.type])
  if (request.kind === 'HALF_DAY' && request.half) {
    rows.push(['Half', request.half === 'FIRST' ? 'First half' : 'Second half'])
  }
  rows.push(['Dates', dateLine(request)])
  if (request.kind !== 'SHORT') rows.push(['Days', String(request.totalDays)])
  if (request.isUnpaid) rows.push(['Paid', 'Unpaid — no balance remaining'])
  rows.push(['Reason', request.reason])

  return rows
    .map(
      ([label, value]) =>
        `<tr><td style="padding:4px 12px 4px 0;color:#666;">${label}</td><td style="padding:4px 0;">${escapeHtml(value)}</td></tr>`,
    )
    .join('')
}

function heading(kind: LeaveEmailKind, request: LeaveRequestDTO): string {
  switch (kind) {
    case 'REQUESTED':
      return `${escapeHtml(request.userName)} requested leave`
    case 'APPROVED':
      return 'Your leave was approved'
    case 'REJECTED':
      return 'Your leave was rejected'
    case 'REVOKED':
      return 'Your approved leave was revoked'
    case 'CANCELLED':
      return 'Your leave request was cancelled'
  }
}

function subject(kind: LeaveEmailKind, request: LeaveRequestDTO): string {
  switch (kind) {
    case 'REQUESTED':
      return `Leave request from ${request.userName} — ${KIND_LABEL[request.kind]}, ${dateLine(request)}`
    case 'APPROVED':
      return `Your leave request was approved — ${dateLine(request)}`
    case 'REJECTED':
      return `Your leave request was rejected — ${dateLine(request)}`
    case 'REVOKED':
      return `Your approved leave was revoked — ${dateLine(request)}`
    case 'CANCELLED':
      return `Your leave request was cancelled — ${dateLine(request)}`
  }
}

function closingLine(kind: LeaveEmailKind, request: LeaveRequestDTO): string {
  const decider = request.approverName ? escapeHtml(request.approverName) : null
  switch (kind) {
    case 'REQUESTED':
      return '<p>This request is waiting in your leave inbox.</p>'
    case 'APPROVED':
      return decider ? `<p>Approved by ${decider}.</p>` : ''
    case 'REJECTED': {
      const by = decider ? ` by ${decider}` : ''
      const note = request.decisionNote
        ? `<p><strong>Reason given${by}:</strong> ${escapeHtml(request.decisionNote)}</p>`
        : `<p>Rejected${by}.</p>`
      return note
    }
    case 'REVOKED':
      return '<p>The request is pending again and needs a fresh decision.</p>'
    case 'CANCELLED':
      return '<p>This request was cancelled by HR and no longer counts against your balance.</p>'
  }
}

export function buildLeaveEmail(
  kind: LeaveEmailKind,
  request: LeaveRequestDTO,
  recipient: EmailRecipient,
): { subject: string; html: string } {
  const cta = kind === 'REQUESTED' ? 'Review the request' : 'View your leave'
  return {
    subject: subject(kind, request),
    html: `
      <h2>${heading(kind, request)}</h2>
      <p>Hi ${escapeHtml(recipient.firstName)},</p>
      <table style="border-collapse:collapse;font-size:14px;">${detailRows(request)}</table>
      ${closingLine(kind, request)}
      <p><a href="${inboxUrl(recipient)}">${cta}</a></p>
    `,
  }
}
