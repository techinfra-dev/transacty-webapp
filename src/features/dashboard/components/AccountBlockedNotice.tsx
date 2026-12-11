import { Button } from '../../../components/ui/Button.tsx'
import { useAccountBlockStore } from '../../../store/accountBlockStore.ts'
import { formatRetryAfterLabel } from '../../../api/rateLimit.ts'

interface AccountBlockedNoticeProps {
  /** Omitted on the login screen, where there is no session to end. */
  onLogout?: () => void
  isLoggingOut?: boolean
  actionLabel?: string
}

const TITLES = {
  suspended: 'Account suspended',
  ip_blocked: 'Network temporarily blocked',
} as const

/**
 * Full-page block for account-level stops (`merchant_suspended`, `ip_blocked`).
 *
 * It deliberately covers the whole screen: while blocked, every portal call
 * fails the same way, so letting the user navigate and retry only produces a
 * stream of identical errors. On the login screen it replaces the form rather
 * than looping the user back to it.
 */
export function AccountBlockedNotice({
  onLogout,
  isLoggingOut = false,
  actionLabel = 'Sign out',
}: AccountBlockedNoticeProps) {
  const kind = useAccountBlockStore((state) => state.kind)
  const message = useAccountBlockStore((state) => state.message)
  const retryAfterSeconds = useAccountBlockStore(
    (state) => state.retryAfterSeconds,
  )

  if (!kind) {
    return null
  }

  return (
    <div
      className="fixed inset-0 z-200 flex items-center justify-center bg-(--color-background) p-6"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="account-blocked-title"
      aria-describedby="account-blocked-description"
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
          id="account-blocked-title"
          className="mt-4 [font-family:var(--font-display)] text-xl font-semibold text-(--color-foreground)"
        >
          {TITLES[kind]}
        </h1>

        <p
          id="account-blocked-description"
          className="mt-2 [font-family:var(--font-body)] text-sm text-(--color-secondary)"
        >
          {message}
        </p>

        {kind === 'ip_blocked' && retryAfterSeconds !== null ? (
          <p className="mt-3 [font-family:var(--font-body)] text-sm text-(--color-secondary)">
            Try again in about {formatRetryAfterLabel(retryAfterSeconds)}.
          </p>
        ) : null}

        {kind === 'suspended' ? (
          <p className="mt-4 [font-family:var(--font-body)] text-sm text-(--color-secondary)">
            Contact support if you believe this is a mistake. Any funds in your
            wallets remain in place.
          </p>
        ) : null}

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
