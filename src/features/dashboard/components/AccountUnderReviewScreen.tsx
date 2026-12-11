import { Link } from '@tanstack/react-router'
import { Button } from '../../../components/ui/Button.tsx'
import type { AuthSessionUser } from '../../auth/services/authSession.ts'

interface AccountUnderReviewScreenProps {
  user: AuthSessionUser | null
  onLogout: () => void
  isLoggingOut?: boolean
  onRecheck?: () => void
  isRechecking?: boolean
}

/**
 * Section F: a new merchant can sign in, but only onboarding works until a
 * Transacty admin approves the account.
 *
 * This replaces the dashboard shell rather than signing the user out — the
 * KYC, MFA and payout-PIN routes they need are still allowed, so the screen
 * links straight to them.
 */
export function AccountUnderReviewScreen({
  user,
  onLogout,
  isLoggingOut = false,
  onRecheck,
  isRechecking = false,
}: AccountUnderReviewScreenProps) {
  const steps = [
    {
      title: 'Complete your KYC',
      description:
        'Submit your business details, directors and documents so we can verify the account.',
      to: '/dashboard/settings',
      search: { tab: 'profile' as const },
      cta: 'Go to KYC',
    },
    {
      title: 'Turn on two-factor authentication',
      description:
        'Protect the account with an authenticator app before you start moving money.',
      to: '/dashboard/settings',
      search: { tab: 'security' as const },
      cta: 'Security settings',
    },
  ]

  return (
    <main className="min-h-screen bg-(--color-background) px-6 py-10">
      <section className="mx-auto w-full max-w-xl">
        <div className="rounded-2xl border border-(--color-accent)/35 bg-(--color-card) p-6 text-center shadow-sm">
          <span
            className="mx-auto inline-flex size-12 items-center justify-center rounded-full bg-amber-100 text-amber-700"
            aria-hidden="true"
          >
            <svg viewBox="0 0 24 24" className="size-6 fill-current">
              <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm1 11h-2V6h2v7Zm0 4h-2v-2h2v2Z" />
            </svg>
          </span>

          <h1 className="mt-4 [font-family:var(--font-display)] text-xl font-semibold text-(--color-foreground)">
            Account under review
          </h1>

          <p className="mt-2 [font-family:var(--font-body)] text-sm text-(--color-secondary)">
            {user?.merchantName
              ? `${user.merchantName} is being reviewed by Transacty.`
              : 'Your account is being reviewed by Transacty.'}{' '}
            You can finish onboarding now — balances, payments and API keys
            unlock once the review is complete.
          </p>

          {onRecheck ? (
            <Button
              type="button"
              className="dash-btn-primary mt-5 w-full"
              onClick={onRecheck}
              disabled={isRechecking}
            >
              {isRechecking ? 'Checking…' : 'Check again'}
            </Button>
          ) : null}
        </div>

        <ul className="mt-4 space-y-3">
          {steps.map((step) => (
            <li
              key={step.title}
              className="rounded-xl border border-(--color-accent)/35 bg-(--color-card) p-4"
            >
              <h2 className="[font-family:var(--font-display)] text-sm font-semibold text-(--color-foreground)">
                {step.title}
              </h2>
              <p className="mt-1 [font-family:var(--font-body)] text-sm text-(--color-secondary)">
                {step.description}
              </p>
              <Link
                to={step.to}
                search={step.search}
                className="dashboard-caption-link mt-2 inline-block text-sm"
              >
                {step.cta}
              </Link>
            </li>
          ))}
        </ul>

        <div className="mt-6 text-center">
          <Button
            type="button"
            variant="ghost"
            className="px-4"
            onClick={onLogout}
            disabled={isLoggingOut}
          >
            {isLoggingOut ? 'Signing out…' : 'Sign out'}
          </Button>
        </div>
      </section>
    </main>
  )
}
