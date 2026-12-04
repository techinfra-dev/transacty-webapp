import { Button } from '../../../components/ui/Button.tsx'
import { useMerchantSuspendedStore } from '../../../store/merchantSuspendedStore.ts'

interface MerchantSuspendedNoticeProps {
  /** Omitted on the login screen, where there is no session to end. */
  onLogout?: () => void
  isLoggingOut?: boolean
  actionLabel?: string
}

/**
 * Full-page block shown when the API reports `merchant_suspended` (403).
 *
 * It deliberately covers the whole screen: while suspended, every portal call
 * fails the same way, so letting the user navigate and retry only produces a
 * stream of identical errors. On the login screen it replaces the form rather
 * than looping the user back to it.
 */
export function MerchantSuspendedNotice({
  onLogout,
  isLoggingOut = false,
  actionLabel = 'Sign out',
}: MerchantSuspendedNoticeProps) {
  const message = useMerchantSuspendedStore((state) => state.message)

  return (
    <div
      className="fixed inset-0 z-200 flex items-center justify-center bg-(--color-background) p-6"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="merchant-suspended-title"
      aria-describedby="merchant-suspended-description"
    >
      <section className="w-full max-w-md rounded-2xl border border-rose-200 bg-(--color-card) p-6 text-center shadow-lg">
        <span
          className="mx-auto inline-flex size-12 items-center justify-center rounded-full bg-rose-100 text-rose-700"
          aria-hidden="true"
        >
          <svg viewBox="0 0 24 24" className="size-6 fill-current">
            <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm1 15h-2v-2h2v2Zm0-4h-2V7h2v6Z" />
          </svg>
        </span>

        <h1
          id="merchant-suspended-title"
          className="mt-4 [font-family:var(--font-display)] text-xl font-semibold text-(--color-foreground)"
        >
          Account suspended
        </h1>

        <p
          id="merchant-suspended-description"
          className="mt-2 [font-family:var(--font-body)] text-sm text-(--color-secondary)"
        >
          {message}
        </p>

        {onLogout ? (
          <Button
            type="button"
            className="dash-btn-primary mt-6 w-full"
            onClick={onLogout}
            disabled={isLoggingOut}
          >
            {isLoggingOut ? 'Signing out…' : actionLabel}
          </Button>
        ) : null}
      </section>
    </div>
  )
}
