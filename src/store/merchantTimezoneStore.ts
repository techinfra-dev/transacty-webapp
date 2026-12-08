import { create } from 'zustand'

/**
 * The merchant's IANA time zone (`GET me/timezone`). Dashboard dates are shown
 * in this zone rather than the viewer's computer zone, so everyone on the team
 * sees the same times. `null` until loaded (or if loading failed): formatters
 * then fall back to the browser zone.
 */
type MerchantTimezoneState = {
  timeZone: string | null
  setTimeZone: (timeZone: string | null) => void
}

export const useMerchantTimezoneStore = create<MerchantTimezoneState>((set) => ({
  timeZone: null,
  setTimeZone: (timeZone) => set({ timeZone }),
}))

/** Non-React read for formatters. Components re-render via DashboardLayout. */
export function getMerchantTimeZone(): string | undefined {
  return useMerchantTimezoneStore.getState().timeZone ?? undefined
}
