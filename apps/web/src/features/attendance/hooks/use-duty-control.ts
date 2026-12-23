import { useState } from 'react'
import type { AttendanceLocation } from '../types'
import { useMyTodayAttendance, useCheckIn, useStartBreak, useEndBreak, useCheckOut } from '../api'
import { deriveState, usedLocations } from '../lib/duty-helpers'

type Pick = 'NONE' | 'IN' | 'BACK'

export function useDutyControl() {
  const { data: record, isLoading } = useMyTodayAttendance()
  const checkIn = useCheckIn()
  const startBreak = useStartBreak()
  const endBreak = useEndBreak()
  const checkOut = useCheckOut()
  const [pick, setPick] = useState<Pick>('NONE')
  const [confirmCheckout, setConfirmCheckout] = useState(false)

  const state = deriveState(record ?? null)
  const locs = usedLocations(record ?? null)
  const pending =
    checkIn.isPending || startBreak.isPending || endBreak.isPending || checkOut.isPending
  const modalPrompt = pick === 'IN' ? 'Where are you working today?' : 'Where are you working now?'

  const handleLocationConfirm = (l: AttendanceLocation) => {
    if (pick === 'IN') checkIn.mutate(l, { onSettled: () => setPick('NONE') })
    else if (pick === 'BACK') endBreak.mutate(l, { onSettled: () => setPick('NONE') })
  }

  return {
    record: record ?? null,
    isLoading,
    state,
    locs,
    pending,
    pick,
    confirmCheckout,
    modalPrompt,
    checkoutPending: checkOut.isPending,
    requestCheckIn: () => setPick('IN'),
    requestBack: () => setPick('BACK'),
    startBreakNow: () => startBreak.mutate(),
    requestCheckout: () => setConfirmCheckout(true),
    runCheckout: () => checkOut.mutate(undefined, { onSettled: () => setConfirmCheckout(false) }),
    handleLocationConfirm,
    closeLocation: () => setPick('NONE'),
    closeCheckout: () => setConfirmCheckout(false),
  }
}

export type DutyControl = ReturnType<typeof useDutyControl>
