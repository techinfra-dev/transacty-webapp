import { useEffect, useState, type ComponentProps } from 'react'
import { Link, useNavigate, useRouterState } from '@tanstack/react-router'
import { Button } from '../../../components/ui/Button.tsx'
import { Input } from '../../../components/ui/Input.tsx'
import { PasswordInput } from '../../../components/ui/PasswordInput.tsx'
import { OtpInput } from '../../../components/ui/OtpInput.tsx'
import { Toast } from '../../../components/ui/Toast.tsx'
import {
  useLoginMutation,
  useMfaVerifyMutation,
} from '../hooks/useAuthMutations.ts'
import { EmailNotVerifiedError } from '../services/authService.ts'
import { useAuthNoticeStore } from '../../../store/authNoticeStore.ts'
import { useAccountBlockStore } from '../../../store/accountBlockStore.ts'
import { AccountBlockedNotice } from '../../dashboard/components/AccountBlockedNotice.tsx'
import {
  getLoginFormErrorMessage,
  loginRequestSchema,
} from '../services/authSchemas.ts'
import { getPostAuthNavigateOptions } from '../utils/postAuthNavigation.ts'
import { TurnstileWidget } from '../../../components/ui/TurnstileWidget.tsx'
import { isTurnstileEnabled } from '../../../utils/turnstile.ts'

type LoginStep = 'credentials' | 'mfa'

export function LoginPage() {
  // A logout that failed with 503 hands us a message to show here, because the
  // dashboard toast unmounts as soon as we land on this page.
  const [errorMessage, setErrorMessage] = useState<string | null>(
    () => useAuthNoticeStore.getState().notice,
  )

  useEffect(() => {
    useAuthNoticeStore.getState().clearNotice()
  }, [])

  const accountBlockKind = useAccountBlockStore((state) => state.kind)
  const [step, setStep] = useState<LoginStep>('credentials')
  const [mfaToken, setMfaToken] = useState<string | null>(null)
  const [mfaEmailHint, setMfaEmailHint] = useState<string | null>(null)
  const [mfaCode, setMfaCode] = useState('')
  const [captchaToken, setCaptchaToken] = useState<string | null>(null)
  // Bumped after every response: a Turnstile token works once.
  const [captchaResetSignal, setCaptchaResetSignal] = useState(0)
  const captchaRequired = isTurnstileEnabled()

  const navigate = useNavigate()
  const search = useRouterState({ select: (state) => state.location.searchStr })
  const nextPath = new URLSearchParams(search).get('next')
  const loginMutation = useLoginMutation()
  const mfaVerifyMutation = useMfaVerifyMutation()

  const handleLogin: NonNullable<ComponentProps<'form'>['onSubmit']> = async (
    event,
  ) => {
    event.preventDefault()
    if (loginMutation.isPending) {
      return
    }

    setErrorMessage(null)
    const formData = new FormData(event.currentTarget)
    const credentials = {
      email: String(formData.get('email') ?? ''),
      password: String(formData.get('password') ?? ''),
    }

    const parsed = loginRequestSchema.safeParse(credentials)
    if (!parsed.success) {
      setErrorMessage(getLoginFormErrorMessage(credentials, parsed.error))
      return
    }

    try {
      const result = await loginMutation.mutateAsync({
        ...parsed.data,
        ...(captchaToken ? { captchaToken } : {}),
      })

      if ('requiresMfa' in result && result.requiresMfa) {
        setMfaToken(result.mfaToken)
        setMfaEmailHint(result.email)
        setMfaCode('')
        setStep('mfa')
        return
      }

      await navigate(getPostAuthNavigateOptions(nextPath))
    } catch (error) {
      if (error instanceof EmailNotVerifiedError) {
        await navigate({
          to: '/resend-verification',
          search: { email: error.email },
        })
        return
      }
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Unable to sign in right now. Please try again.',
      )
    } finally {
      // The token is spent whatever the outcome (wrong password, 429, success).
      setCaptchaResetSignal((value) => value + 1)
    }
  }

  const handleMfaVerify: NonNullable<ComponentProps<'form'>['onSubmit']> = async (
    event,
  ) => {
    event.preventDefault()
    if (mfaVerifyMutation.isPending || !mfaToken) {
      return
    }

    setErrorMessage(null)

    try {
      await mfaVerifyMutation.mutateAsync({
        mfaToken,
        code: mfaCode,
      })
      await navigate(getPostAuthNavigateOptions(nextPath))
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Unable to verify your code. Please try again.',
      )
    }
  }

  const isBusy = loginMutation.isPending || mfaVerifyMutation.isPending

  // Sections D and G: a suspended merchant or a blocked network must not be
  // looped back to the login form.
  if (accountBlockKind) {
    return <AccountBlockedNotice />
  }

  return (
    <>
      {step === 'credentials' ? (
        <form
          key="credentials"
          className="auth-form-enter space-y-5"
          onSubmit={handleLogin}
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
              placeholder="Enter your email"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="password"
                className="[font-family:var(--font-body)] text-sm font-semibold text-(--auth-surface-text)"
              >
                Password
              </label>
              <Link
                to="/forgot-password"
                className="[font-family:var(--font-body)] text-xs font-medium text-(--auth-link) transition hover:text-(--auth-link-hover)"
              >
                Forgot password?
              </Link>
            </div>
            <PasswordInput
              id="password"
              name="password"
              autoComplete="current-password"
              placeholder="Enter your password"
            />
          </div>

          <TurnstileWidget
            onToken={setCaptchaToken}
            resetSignal={captchaResetSignal}
          />

          <Button
            type="submit"
            className="w-full"
            disabled={isBusy || (captchaRequired && !captchaToken)}
          >
            {loginMutation.isPending ? (
              <span className="inline-flex items-center gap-2">
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-(--color-background)/40 border-t-(--color-background)" />
                Signing in...
              </span>
            ) : (
              'Sign in'
            )}
          </Button>

          <p className="pt-1 text-center [font-family:var(--font-body)] text-sm text-(--auth-surface-muted)">
            Don&apos;t have an account?{' '}
            <Link
              to="/request-access"
              className="font-semibold text-(--auth-link) transition hover:text-(--auth-link-hover)"
            >
              Request access
            </Link>
          </p>
        </form>
      ) : (
        <form
          key="mfa"
          className="auth-form-enter space-y-5"
          onSubmit={handleMfaVerify}
        >
          <div className="space-y-1">
            <p className="[font-family:var(--font-body)] text-sm text-(--color-secondary)">
              Two-factor authentication is enabled for{' '}
              <span className="font-medium text-(--color-foreground)">
                {mfaEmailHint ?? 'your account'}
              </span>
              . Open your authenticator app and enter the 6-digit code.
            </p>
          </div>

          <div className="space-y-3">
            <p className="[font-family:var(--font-body)] text-sm font-medium text-(--color-foreground)">
              Authentication code
            </p>
            <OtpInput
              value={mfaCode}
              onChange={setMfaCode}
              disabled={isBusy}
              autoFocus
              aria-label="6-digit authentication code"
              aria-describedby="mfa-code-hint"
            />
            <p
              id="mfa-code-hint"
              className="[font-family:var(--font-body)] text-xs text-(--color-secondary)"
            >
              Enter the 6-digit code from your authenticator app.
            </p>
          </div>

          <Button
            type="submit"
            className="w-full"
            disabled={isBusy || mfaCode.length !== 6}
          >
            {mfaVerifyMutation.isPending ? (
              <span className="inline-flex items-center gap-2">
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-(--color-background)/40 border-t-(--color-background)" />
                Verifying...
              </span>
            ) : (
              'Verify and continue'
            )}
          </Button>

          <Button
            type="button"
            variant="ghost"
            className="w-full"
            disabled={isBusy}
            onClick={() => {
              setStep('credentials')
              setMfaToken(null)
              setMfaEmailHint(null)
              setMfaCode('')
              setErrorMessage(null)
            }}
          >
            Back to sign in
          </Button>
        </form>
      )}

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
