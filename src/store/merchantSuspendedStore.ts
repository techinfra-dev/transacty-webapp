import { create } from 'zustand'

/**
 * Set when the API reports the merchant account is suspended
 * (`code: "merchant_suspended"`).
 *
 * This is an account-level stop, not a per-request failure: once it is set the
 * dashboard shows a blocking notice instead of letting the user keep trying
 * actions that will all fail. It is cleared only by signing out.
 */
interface MerchantSuspendedState {
  isSuspended: boolean
  message: string | null
  markSuspended: (message?: string | null) => void
  clearSuspended: () => void
}

export const DEFAULT_MERCHANT_SUSPENDED_MESSAGE =
  'This merchant account has been suspended. Payments, payouts and settings are unavailable until it is reinstated.'

export const useMerchantSuspendedStore = create<MerchantSuspendedState>()(
  (set) => ({
    isSuspended: false,
    message: null,
    markSuspended: (message) =>
      set({
        isSuspended: true,
        message: message?.trim() || DEFAULT_MERCHANT_SUSPENDED_MESSAGE,
      }),
    clearSuspended: () => set({ isSuspended: false, message: null }),
  }),
)
