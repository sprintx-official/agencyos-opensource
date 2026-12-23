import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { createProjectSchema, updateProjectSchema } from '@agencyos/validation'
import { extractErrorMessage } from '@/shared/lib/api'
import { CreatableSelect } from '@/shared/components/creatable-select'
import { Modal } from '@/shared/components/modal'
import { SelectMenu } from '@/shared/components/select-menu'
import type { Project } from '@agencyos/types'
import type { Resolver } from 'react-hook-form'
import type { z } from 'zod'
import { useAccountOptions, useCreateProject, useUpdateProject } from '../api/projects'
import { InlineClientForm } from './inline-client-form'
import { inputClass, labelClass } from '@/shared/lib/constants'

const STATUS_OPTIONS = [
  { value: 'PENDING', label: 'Pending' },
  { value: 'IN_PROGRESS', label: 'In Progress' },
  { value: 'REVIEW', label: 'Review' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'ON_HOLD', label: 'On Hold' },
  { value: 'CANCELLED', label: 'Cancelled' },
]

type CreateForm = z.input<typeof createProjectSchema>
type UpdateForm = z.input<typeof updateProjectSchema>

interface ProjectFormDialogProps {
  open: boolean
  onClose: () => void
  project?: Project
  defaultAccountId?: string
}

export function ProjectFormDialog({
  open,
  onClose,
  project,
  defaultAccountId,
}: ProjectFormDialogProps) {
  const isEdit = !!project
  const queryClient = useQueryClient()

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<CreateForm>({
    resolver: zodResolver(
      isEdit ? updateProjectSchema : createProjectSchema,
    ) as unknown as Resolver<CreateForm>,
    defaultValues: isEdit
      ? {
          name: project.name,
          status: project.status,
          description: project.description || '',
        }
      : {
          name: '',
          accountId: defaultAccountId || '',
          status: 'PENDING' as const,
          description: '',
        },
  })

  useEffect(() => {
    if (open) {
      reset(
        isEdit && project
          ? {
              name: project.name,
              status: project.status,
              description: project.description || '',
            }
          : {
              name: '',
              accountId: defaultAccountId || '',
              status: 'PENDING' as const,
              description: '',
            },
      )
    }
  }, [open, project, isEdit, reset, defaultAccountId])

  const { data: accounts = [] } = useAccountOptions(open && !isEdit)

  const createMutation = useCreateProject({
    onSuccess: (createdProject) => {
      queryClient.invalidateQueries({ queryKey: ['projects'] })
      queryClient.invalidateQueries({ queryKey: ['projects', createdProject.id] })
      queryClient.invalidateQueries({ queryKey: ['accounts'] })
      toast.success('Project created')
      onClose()
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Failed to create project')),
  })

  const updateMutation = useUpdateProject(project?.id, {
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects'] })
      queryClient.invalidateQueries({ queryKey: ['projects', project!.id] })
      queryClient.invalidateQueries({ queryKey: ['accounts'] })
      toast.success('Project updated')
      onClose()
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Failed to update project')),
  })

  const onSubmit = (data: CreateForm) => {
    if (isEdit) {
      updateMutation.mutate(data as UpdateForm)
    } else {
      createMutation.mutate(data)
    }
  }

  const isPending = createMutation.isPending || updateMutation.isPending

  return (
    <Modal open={open} onClose={onClose}>
      <div className="relative bg-white rounded-2xl border border-border shadow-2xl w-full max-w-xl max-h-[90vh] flex flex-col modal-panel">
        <div className="flex items-center justify-between px-6 pt-6 pb-4 border-b border-border">
          <h2
            className="text-2xl text-ink"
            style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
          >
            {isEdit ? 'Edit Project' : 'Add Project'}
          </h2>
          <button
            onClick={onClose}
            aria-label="Close"
            className="text-muted hover:text-ink transition-colors p-1.5 hover:bg-warm rounded-lg"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <div className="overflow-y-auto flex-1 px-6 py-5">
          <form
            id="project-form"
            onSubmit={handleSubmit((data) => onSubmit(data))}
            className="space-y-5"
          >
            <div>
              <p className="text-[10px] font-semibold text-muted/60 uppercase tracking-widest mb-3">
                Basic Info
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>Name</label>
                  <input
                    type="text"
                    placeholder="Project name"
                    {...register('name')}
                    className={inputClass}
                  />
                  {errors.name && (
                    <p className="text-xs text-tag-red-text mt-1">
                      {errors.name.message as string}
                    </p>
                  )}
                </div>
                {!isEdit && (
                  <div>
                    <label className={labelClass}>Account</label>
                    <CreatableSelect
                      options={accounts.map((c) => ({
                        value: c.id,
                        label: c.name,
                      }))}
                      value={watch('accountId') || ''}
                      onChange={(val) => setValue('accountId', val, { shouldValidate: true })}
                      placeholder="Select account..."
                      createLabel="+ New Account"
                      renderCreateForm={({ onCreated, onCancel }) => (
                        <InlineClientForm onCreated={onCreated} onCancel={onCancel} />
                      )}
                    />
                    {errors.accountId && (
                      <p className="text-xs text-tag-red-text mt-1">
                        {errors.accountId.message as string}
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div className="mt-3">
                <label className={labelClass}>
                  Description{' '}
                  <span className="normal-case tracking-normal font-normal text-muted/50">
                    (optional)
                  </span>
                </label>
                <textarea
                  placeholder="Brief project description..."
                  rows={3}
                  {...register('description')}
                  className={inputClass + ' resize-none'}
                />
              </div>
            </div>

            <div className="border-t border-border" />

            <div>
              <p className="text-[10px] font-semibold text-muted/60 uppercase tracking-widest mb-3">
                Status
              </p>

              <div>
                <label className={labelClass}>Status</label>
                <SelectMenu
                  ariaLabel="Status"
                  value={watch('status') ?? 'PENDING'}
                  onChange={(v) =>
                    setValue('status', v as CreateForm['status'], { shouldDirty: true })
                  }
                  options={STATUS_OPTIONS}
                />
              </div>
            </div>
          </form>
        </div>

        <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-border bg-surface/80 backdrop-blur-sm rounded-b-2xl">
          <button
            type="button"
            onClick={onClose}
            className="text-sm text-muted hover:text-ink px-4 py-2.5 rounded-lg hover:bg-warm transition-colors"
          >
            Cancel
          </button>
          {isEdit ? (
            <button
              type="submit"
              form="project-form"
              disabled={isPending}
              className="flex items-center gap-2 bg-ink text-surface text-sm font-medium px-5 py-2.5 rounded-lg hover:bg-accent transition-colors disabled:opacity-50"
            >
              {isPending ? 'Saving...' : 'Save Changes'}
            </button>
          ) : (
            <button
              type="submit"
              form="project-form"
              disabled={isPending}
              className="flex items-center gap-2 bg-ink text-surface text-sm font-medium px-5 py-2.5 rounded-lg hover:bg-accent transition-colors disabled:opacity-50"
            >
              {isPending ? 'Creating...' : 'Create Project'}
            </button>
          )}
        </div>
      </div>
    </Modal>
  )
}
