import { useMemo, useState, type ComponentProps } from 'react'
import { Link, useNavigate, useRouterState } from '@tanstack/react-router'
import { Button } from '../../../components/ui/Button.tsx'
import { Input } from '../../../components/ui/Input.tsx'
import { Toast } from '../../../components/ui/Toast.tsx'
import { useResetPasswordMutation } from '../hooks/useAuthMutations.ts'
import { resetPasswordRequestSchema } from '../services/authSchemas.ts'

export function ResetPasswordPage() {
  const navigate = useNavigate()
  const search = useRouterState({ select: (state) => state.location.search })
  const token = useMemo(
    () => new URLSearchParams(search).get('token') ?? '',
    [search],
  )

  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  const resetMutation = useResetPasswordMutation()

  const handleSubmit: NonNullable<ComponentProps<'form'>['onSubmit']> = async (
    event,
  ) => {
    event.preventDefault()
    if (resetMutation.isPending || !token) {
      return
    }

    setErrorMessage(null)
    setSuccessMessage(null)
    const formData = new FormData(event.currentTarget)
    const password = String(formData.get('password') ?? '')
    const confirm = String(formData.get('confirmPassword') ?? '')

    if (password !== confirm) {
      setErrorMessage('Passwords do not match.')
      return
    }

    const parsed = resetPasswordRequestSchema.safeParse({ token, password })
    if (!parsed.success) {
      setErrorMessage(
        parsed.error.issues.find((issue) => issue.path[0] === 'password')?.message ??
          'Please enter a stronger password.',
      )
      return
    }

    try {
      await resetMutation.mutateAsync(parsed.data)
      setSuccessMessage('Your password has been updated. You can sign in now.')
      window.setTimeout(() => {
        void navigate({ to: '/login' })
      }, 1600)
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Unable to reset your password. Please try again.',
      )
    }
  }

  if (!token) {
    return (
      <div className="auth-form-enter space-y-5">
        <p className="[font-family:var(--font-body)] text-sm text-(--auth-surface-muted)">
          This reset link is missing a valid token. Request a new link from the
          forgot password page.
        </p>
        <Button
          type="button"
          className="w-full bg-[#2d3237]! text-white! hover:bg-[#3a4046]!"
          onClick={() => void navigate({ to: '/forgot-password' })}
        >
          Forgot password
        </Button>
        <p className="text-center [font-family:var(--font-body)] text-sm text-(--auth-surface-muted)">
          <Link
            to="/login"
            className="font-semibold text-(--auth-link) transition hover:text-(--auth-link-hover)"
          >
            Back to sign in
          </Link>
        </p>
      </div>
    )
  }

  return (
    <>
      <form className="auth-form-enter space-y-5" onSubmit={handleSubmit} noValidate>
        <div className="space-y-1.5">
          <label
            htmlFor="password"
            className="[font-family:var(--font-body)] text-sm font-semibold text-(--auth-surface-text)"
          >
            New password
          </label>
          <div className="relative">
            <Input
              id="password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              minLength={10}
              maxLength={128}
              placeholder="Create a strong password"
              className="pr-14"
              aria-describedby="reset-password-requirements"
            />
            <Button
              type="button"
              variant="ghost"
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute inset-y-0 right-0 h-auto cursor-pointer rounded-none bg-transparent px-3 text-xs font-medium text-(--auth-surface-muted) hover:bg-transparent hover:text-(--auth-surface-text)"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? 'Hide' : 'Show'}
            </Button>
          </div>
          <p
            id="reset-password-requirements"
            className="[font-family:var(--font-body)] text-xs leading-5 text-(--auth-surface-muted)"
          >
            At least 10 characters, including a letter and a number. Avoid common
            passwords.
          </p>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="confirmPassword"
            className="[font-family:var(--font-body)] text-sm font-semibold text-(--auth-surface-text)"
          >
            Confirm new password
          </label>
          <div className="relative">
            <Input
              id="confirmPassword"
              name="confirmPassword"
              type={showConfirmPassword ? 'text' : 'password'}
              autoComplete="new-password"
              minLength={10}
              maxLength={128}
              placeholder="Repeat your password"
              className="pr-14"
            />
            <Button
              type="button"
              variant="ghost"
              onClick={() => setShowConfirmPassword((prev) => !prev)}
              className="absolute inset-y-0 right-0 h-auto cursor-pointer rounded-none bg-transparent px-3 text-xs font-medium text-(--auth-surface-muted) hover:bg-transparent hover:text-(--auth-surface-text)"
              aria-label={
                showConfirmPassword
                  ? 'Hide confirm new password'
                  : 'Show confirm new password'
              }
            >
              {showConfirmPassword ? 'Hide' : 'Show'}
            </Button>
          </div>
        </div>

        <Button type="submit" className="w-full" disabled={resetMutation.isPending}>
          {resetMutation.isPending ? (
            <span className="inline-flex items-center gap-2">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-(--color-background)/40 border-t-(--color-background)" />
              Updating password...
            </span>
          ) : (
            'Reset password'
          )}
        </Button>

        <p className="pt-1 text-center [font-family:var(--font-body)] text-sm text-(--auth-surface-muted)">
          <Link
            to="/login"
            className="font-semibold text-(--auth-link) transition hover:text-(--auth-link-hover)"
          >
            Back to sign in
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
      {successMessage ? (
        <Toast
          message={successMessage}
          variant="success"
          onClose={() => setSuccessMessage(null)}
        />
      ) : null}
    </>
  )
}
