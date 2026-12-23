import { toast } from 'sonner'
import { Modal } from '@/shared/components/modal/modal'
import { extractErrorMessage } from '@/shared/lib/api'
import { useDeleteEmployee } from '../api/employees'
import type { EmployeeRecord } from '../types'

type Props = {
  employee: EmployeeRecord
  onClose: () => void
  onDeleted: (employeeId: string) => void
}

export function DeleteEmployeeDialog({ employee, onClose, onDeleted }: Props) {
  const mutation = useDeleteEmployee(employee.userId)
  const confirm = async () => {
    try {
      await mutation.mutateAsync()
      toast.success('Employee record deleted')
      onDeleted(employee.id)
      onClose()
    } catch (error) {
      toast.error(extractErrorMessage(error, 'Could not delete employee record'))
    }
  }

  return (
    <Modal open onClose={onClose}>
      <div className="mx-4 w-full max-w-md rounded-2xl border border-border bg-white shadow-2xl sm:mx-0">
        <div className="border-b border-border px-6 pb-4 pt-6">
          <h2 className="text-xl font-semibold text-ink">Delete employee record?</h2>
          <p className="mt-1 text-sm text-muted">
            This permanently removes the HR record and its attached documents. The user account will
            not be deleted.
          </p>
        </div>
        <div className="px-6 py-5">
          <p className="font-medium text-ink">
            {employee.user.firstName} {employee.user.lastName}
          </p>
          <p className="mt-1 text-sm text-muted">{employee.employeeCode}</p>
          <p className="mt-4 text-xs leading-5 text-muted"></p>
        </div>
        <div className="flex justify-end gap-2 rounded-b-2xl border-t border-border bg-surface px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-4 py-2 text-sm text-muted hover:bg-warm hover:text-ink"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={confirm}
            disabled={mutation.isPending}
            className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            {mutation.isPending ? 'Deleting…' : 'Delete employee record'}
          </button>
        </div>
      </div>
    </Modal>
  )
}
