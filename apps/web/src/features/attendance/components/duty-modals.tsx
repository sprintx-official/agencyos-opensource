import { LocationModal } from './location-modal'
import { CheckoutConfirmModal } from './checkout-confirm-modal'
import type { DutyControl } from '../hooks/use-duty-control'

export function DutyModals({ control }: { control: DutyControl }) {
  return (
    <>
      <LocationModal
        open={control.pick !== 'NONE'}
        prompt={control.modalPrompt}
        pending={control.pending}
        onConfirm={control.handleLocationConfirm}
        onClose={control.closeLocation}
      />
      <CheckoutConfirmModal
        open={control.confirmCheckout}
        pending={control.checkoutPending}
        onConfirm={control.runCheckout}
        onClose={control.closeCheckout}
      />
    </>
  )
}
