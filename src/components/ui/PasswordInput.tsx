import { useState, type InputHTMLAttributes } from 'react'
import { Input } from './Input.tsx'

type PasswordInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>

/**
 * Password field with its own Show/Hide toggle. Used on every auth page so
 * password visibility behaves the same everywhere.
 */
export function PasswordInput({ className, ...props }: PasswordInputProps) {
  const [isVisible, setIsVisible] = useState(false)

  return (
    <div className="relative">
      <Input
        {...props}
        type={isVisible ? 'text' : 'password'}
        className={['pr-16', className].filter(Boolean).join(' ')}
      />
      <button
        type="button"
        onClick={() => setIsVisible((prev) => !prev)}
        className="absolute inset-y-0 right-0 cursor-pointer px-3 [font-family:var(--font-body)] text-[13px] font-medium text-(--auth-surface-muted) transition hover:text-(--auth-surface-text) focus-visible:text-(--auth-surface-text) focus-visible:outline-none"
        aria-label={isVisible ? 'Hide password' : 'Show password'}
        aria-pressed={isVisible}
        aria-controls={props.id}
      >
        {isVisible ? 'Hide' : 'Show'}
      </button>
    </div>
  )
}
