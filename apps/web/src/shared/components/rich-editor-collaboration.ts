export function renderCollaborationCaret(user: Record<string, unknown>): HTMLElement {
  const color = collaborationColor(user.color)
  const caret = document.createElement('span')
  caret.className = 'collaboration-carets__caret'
  caret.style.setProperty('--collaborator-color', color)

  const label = document.createElement('span')
  label.className = 'collaboration-carets__label'
  label.textContent = typeof user.name === 'string' ? user.name : 'Collaborator'
  caret.append(label)
  return caret
}

export function renderCollaborationSelection(user: Record<string, unknown>) {
  const color = collaborationColor(user.color)
  return {
    class: 'collaboration-carets__selection',
    style: `--collaborator-color: ${color}; background-color: ${color}33`,
  }
}

function collaborationColor(value: unknown): string {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value : '#64748B'
}
