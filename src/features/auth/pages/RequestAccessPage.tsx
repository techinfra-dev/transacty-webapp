import { useState, type ComponentProps } from 'react'
import { Link } from '@tanstack/react-router'
import { Button } from '../../../components/ui/Button.tsx'
import { Input } from '../../../components/ui/Input.tsx'
import { Toast } from '../../../components/ui/Toast.tsx'
import { TurnstileWidget } from '../../../components/ui/TurnstileWidget.tsx'
import { isTurnstileEnabled } from '../../../utils/turnstile.ts'
import { createAccessRequest } from '../services/publicAccessService.ts'
import { accessRequestPayloadSchema } from '../services/publicAccessSchemas.ts'

/**
 * Section J: sign-up is invite-only, so prospects request access and an admin
 * sends a one-time invite link by email.
 */
export function RequestAccessPage() {
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [captchaToken, setCaptchaToken] = useState<string | null>(null)
  const [captchaResetSignal, setCaptchaResetSignal] = useState(0)
  const captchaRequired = isTurnstileEnabled()

  const handleSubmit: NonNullable<ComponentProps<'form'>['onSubmit']> = async (
    event,
  ) => {
    event.preventDefault()
    if (isSubmitting) {
      return
    }
    setErrorMessage(null)

    const formData = new FormData(event.currentTarget)
    const parsed = accessRequestPayloadSchema.safeParse({
      businessName: String(formData.get('businessName') ?? ''),
      email: String(formData.get('email') ?? ''),
      country: String(formData.get('country') ?? '') || undefined,
      website: String(formData.get('website') ?? '') || undefined,
      message: String(formData.get('message') ?? '') || undefined,
      ...(captchaToken ? { captchaToken } : {}),
    })
    if (!parsed.success) {
      setErrorMessage(
        parsed.error.issues[0]?.message ?? 'Check the form and try again.',
      )
      return
    }

    setIsSubmitting(true)
    try {
      const result = await createAccessRequest(parsed.data)
      setSuccessMessage(
        result.message?.trim() ||
          "Thanks — we'll review your request and email you an invitation.",
      )
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Unable to send your request right now. Please try again.',
      )
    } finally {
      // The token is spent whether the call succeeded or not.
      setCaptchaResetSignal((value) => value + 1)
      setIsSubmitting(false)
    }
  }

  if (successMessage) {
    return (
      <div className="auth-form-enter space-y-4 text-center">
        <h2 className="[font-family:var(--font-display)] text-lg font-semibold text-(--color-foreground)">
          Request received
        </h2>
        <p className="[font-family:var(--font-body)] text-sm text-(--color-secondary)">
          {successMessage}
        </p>
        <Link to="/login" className="dashboard-caption-link text-sm">
          Back to sign in
        </Link>
      </div>
    )
  }

  return (
    <>
      <form className="auth-form-enter space-y-5" onSubmit={handleSubmit}>
        <p className="[font-family:var(--font-body)] text-sm text-(--color-secondary)">
          Transacty accounts are invite-only. Tell us about your business and
          we'll email you an invitation.
        </p>

        <label className="block space-y-1">
          <span className="settings-hint">Business name</span>
          <Input name="businessName" placeholder="Acme Ltd" required />
        </label>

        <label className="block space-y-1">
          <span className="settings-hint">Business email</span>
          <Input
            name="email"
            type="email"
            placeholder="you@acme.com"
            required
          />
        </label>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block space-y-1">
            <span className="settings-hint">Country (optional)</span>
            <Input name="country" placeholder="Nigeria" />
          </label>
          <label className="block space-y-1">
            <span className="settings-hint">Website (optional)</span>
            <Input name="website" placeholder="https://acme.com" />
          </label>
        </div>

        <label className="block space-y-1">
          <span className="settings-hint">Anything else? (optional)</span>
          <Input name="message" placeholder="What do you want to build?" />
        </label>

        <TurnstileWidget
          onToken={setCaptchaToken}
          resetSignal={captchaResetSignal}
        />

        <Button
          type="submit"
          className="w-full"
          disabled={isSubmitting || (captchaRequired && !captchaToken)}
        >
          {isSubmitting ? 'Sending…' : 'Request access'}
        </Button>

        <p className="[font-family:var(--font-body)] text-center text-sm text-(--color-secondary)">
          Already have an account?{' '}
          <Link to="/login" className="dashboard-caption-link">
            Sign in
          </Link>
        </p>
      </form>

      {errorMessage ? (
        <Toast
          message={errorMessage}
          variant="error"
          onClose={() => setErrorMessage(null)}
        />
      ) : null}
    </>
  )
}
