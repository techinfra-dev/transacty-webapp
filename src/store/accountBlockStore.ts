import { create } from 'zustand'

/**
 * Account-level stops that make the whole dashboard unusable.
 *
 * These are not per-request failures: once set, every later call fails the
 * same way, so the app shows one blocking notice instead of a stream of
 * identical errors on each screen.
 *
 *  - `suspended`  — 403 `merchant_suspended` (section D)
 *  - `ip_blocked` — 403 `ip_blocked` from the tripwire, lasts ~1 hour (section G)
 */
export type AccountBlockKind = 'suspended' | 'ip_blocked'

interface AccountBlockState {
  kind: AccountBlockKind | null
  message: string | null
  /** Seconds from `Retry-After`, when the block is time-limited. */
  retryAfterSeconds: number | null
  blockAccount: (
    kind: AccountBlockKind,
    message?: string | null,
    retryAfterSeconds?: number | null,
  ) => void
  clearBlock: () => void
}

export const DEFAULT_BLOCK_MESSAGES: Record<AccountBlockKind, string> = {
  suspended:
    'This merchant account has been suspended. Payments, payouts and settings are unavailable until it is reinstated.',
  ip_blocked: 'Access from this network is temporarily blocked.',
}

export const useAccountBlockStore = create<AccountBlockState>()((set) => ({
  kind: null,
  message: null,
  retryAfterSeconds: null,
  blockAccount: (kind, message, retryAfterSeconds = null) =>
    set({
      kind,
      message: message?.trim() || DEFAULT_BLOCK_MESSAGES[kind],
      retryAfterSeconds,
    }),
  clearBlock: () => set({ kind: null, message: null, retryAfterSeconds: null }),
}))
