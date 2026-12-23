import { useDutyControl } from '../hooks/use-duty-control'
import { DutyBody } from './duty-content'
import { DutyModals } from './duty-modals'

export function MobileDutyBar() {
  const control = useDutyControl()
  if (control.isLoading) return null

  return (
    <>
      <div className="fixed left-4 right-4 z-40 bottom-[calc(5.25rem+env(safe-area-inset-bottom,0px))] md:hidden">
        <div className="rounded-2xl border border-border bg-white px-3 py-2 shadow-[0_4px_18px_rgba(0,0,0,0.10)]">
          <DutyBody control={control} orientation="split" />
        </div>
      </div>

      <DutyModals control={control} />
    </>
  )
}
