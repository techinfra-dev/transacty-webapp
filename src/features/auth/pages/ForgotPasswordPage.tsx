import { useRef, useState, type ComponentProps } from 'react'
import { Link } from '@tanstack/react-router'
import { Button } from '../../../components/ui/Button.tsx'
import { Input } from '../../../components/ui/Input.tsx'
import { Toast } from '../../../components/ui/Toast.tsx'
import { useForgotPasswordMutation } from '../hooks/useAuthMutations.ts'
import { TurnstileWidget } from '../../../components/ui/TurnstileWidget.tsx'
import { isTurnstileEnabled } from '../../../utils/turnstile.ts'
import {
  forgotPasswordRequestSchema,
  getForgotPasswordFormErrorMessage,
} from '../services/authSchemas.ts'

export function ForgotPasswordPage() {
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [infoMessage, setInfoMessage] = useState<string | null>(null)
  const requestInFlightRef = useRef(false)
  const forgotMutation = useForgotPasswordMutation()
  const [captchaToken, setCaptchaToken] = useState<string | null>(null)
  // Bumped after every response: a Turnstile token works once.
  const [captchaResetSignal, setCaptchaResetSignal] = useState(0)
  const captchaRequired = isTurnstileEnabled()

  const handleSubmit: NonNullable<ComponentProps<'form'>['onSubmit']> = async (
    event,
  ) => {
    event.preventDefault()
    if (requestInFlightRef.current || forgotMutation.isPending) {
      return
    }

    setErrorMessage(null)
    setInfoMessage(null)
    const formData = new FormData(event.currentTarget)
    const email = String(formData.get('email') ?? '')
    const parsed = forgotPasswordRequestSchema.safeParse({ email })
    if (!parsed.success) {
      setErrorMessage(getForgotPasswordFormErrorMessage(email))
      return
    }

    requestInFlightRef.current = true
    try {
      const result = await forgotMutation.mutateAsync({
        ...parsed.data,
        ...(captchaToken ? { captchaToken } : {}),
      })
      setInfoMessage(result.message)
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Unable to send reset instructions. Please try again.',
      )
    } finally {
      // The token is spent whether the call succeeded or not.
      setCaptchaResetSignal((value) => value + 1)
      requestInFlightRef.current = false
    }
  }

  return (
    <>
      <form
        className="auth-form-enter space-y-5"
        onSubmit={handleSubmit}
        noValidate
        aria-busy={forgotMutation.isPending}
      >
        <div className="space-y-1.5">
          <label
            htmlFor="email"
            className="[font-family:var(--font-body)] text-sm font-semibold text-(--auth-surface-text)"
          >
            Email
          </label>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@company.com"
          />
        </div>

        <TurnstileWidget
          onToken={setCaptchaToken}
          resetSignal={captchaResetSignal}
        />

        <Button
          type="submit"
          className="w-full"
          disabled={
            forgotMutation.isPending || (captchaRequired && !captchaToken)
          }
        >
          {forgotMutation.isPending ? (
            <span className="inline-flex items-center gap-2">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-(--color-background)/40 border-t-(--color-background)" />
              Sending...
            </span>
          ) : (
            'Send reset link'
          )}
        </Button>

        <p className="pt-1 text-center [font-family:var(--font-body)] text-sm text-(--auth-surface-muted)">
          Remember your password?{' '}
          <Link
            to="/login"
            className="font-semibold text-(--auth-link) transition hover:text-(--auth-link-hover)"
          >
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
      {infoMessage ? (
        <Toast
          message={infoMessage}
          variant="success"
          onClose={() => setInfoMessage(null)}
        />
      ) : null}
    </>
  )
}
