// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import { useForm } from 'react-hook-form'
import { Modal } from './modal'
import { ProjectSelect } from './project-select'

const cleanup: (() => void)[] = []
afterEach(() => cleanup.splice(0).forEach((fn) => fn()))

function mount(node: React.ReactNode) {
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  act(() => root.render(node))
  cleanup.push(() => {
    act(() => root.unmount())
    host.remove()
  })
  act(() => document.querySelector<HTMLButtonElement>('button[aria-label="Project"]')!.click())
}

async function press(key: string) {
  await act(async () => {
    document
      .querySelector('input')!
      .dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
  })
}

it('preserves All projects and the separate No project filter value', () => {
  const onChange = vi.fn()
  mount(
    <ProjectSelect
      projects={[{ id: 'p', name: 'Alpha' }]}
      value=""
      onChange={onChange}
      emptyLabel="All projects"
      additionalOptions={[{ id: 'none', name: 'No project' }]}
    />,
  )
  expect(document.querySelector('[role=option]')?.textContent).toContain('All projects')
  act(() => {
    const option = [...document.querySelectorAll<HTMLButtonElement>('[role=option]')].find(
      (el) => el.textContent === 'No project',
    )!
    option.click()
  })
  expect(onChange).toHaveBeenCalledExactlyOnceWith('none')
})

it('Escape closes the picker without closing its parent modal', async () => {
  const onClose = vi.fn()
  mount(
    <Modal open onClose={onClose}>
      <ProjectSelect projects={[]} value="" onChange={vi.fn()} />
    </Modal>,
  )
  await press('Escape')
  expect(document.querySelector('[role=listbox]')).toBeNull()
  expect(document.querySelector('[role=dialog]')).not.toBeNull()
  expect(onClose).not.toHaveBeenCalled()
})

it('keeps the current project visible when it is absent from fetched options', () => {
  mount(
    <ProjectSelect
      projects={[]}
      value="p"
      currentProject={{ id: 'p', name: 'Archived project' }}
      onChange={vi.fn()}
    />,
  )
  expect(document.querySelector('button[aria-label="Project"]')?.textContent).toBe(
    'Archived project',
  )
  expect(document.querySelector('[role=option][aria-selected=true]')?.textContent).toContain(
    'Archived project',
  )
})

it('does not select a project when Enter confirms composed text', async () => {
  const onChange = vi.fn()
  mount(<ProjectSelect projects={[{ id: 'p', name: 'Alpha' }]} value="" onChange={onChange} />)
  await press('ArrowDown')
  await press('ArrowDown')
  await act(async () => {
    document
      .querySelector('input')!
      .dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true }),
      )
  })
  expect(onChange).not.toHaveBeenCalled()
  expect(document.querySelector('[role=listbox]')).not.toBeNull()
})

it('updates and submits a react-hook-form project field', async () => {
  const submit = vi.fn()
  function Form() {
    const { watch, setValue, handleSubmit } = useForm({ defaultValues: { projectId: '' } })
    return (
      <form onSubmit={handleSubmit(submit)}>
        <ProjectSelect
          projects={[{ id: 'p', name: 'Alpha' }]}
          value={watch('projectId')}
          onChange={(value) => setValue('projectId', value, { shouldDirty: true })}
        />
        <button type="submit">Save</button>
      </form>
    )
  }
  mount(<Form />)
  act(() => document.querySelectorAll<HTMLButtonElement>('[role=option]')[1]!.click())
  await act(async () =>
    document
      .querySelector('form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })),
  )
  expect(submit.mock.calls[0]?.[0]).toEqual({ projectId: 'p' })
})
